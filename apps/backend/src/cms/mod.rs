use std::{
    collections::{BTreeSet, HashMap},
    path::PathBuf,
    sync::Arc,
};

use anyhow::Result;
use axum::{
    body::Bytes,
    extract::{Path, Query, State},
    http::{HeaderMap, HeaderValue, StatusCode, header},
    response::{IntoResponse, Response},
};
use chrono::Utc;
use http::request::Parts;
use rmcp::{
    ErrorData, RoleServer, ServerHandler,
    handler::server::{
        common::Extension,
        skill_catalog::SkillCatalog,
        wrapper::{Json, Parameters},
    },
    model::*,
    schemars::{self, JsonSchema},
    service::RequestContext,
    tool, tool_handler, tool_router,
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use turso::Connection;
use uuid::Uuid;

use crate::cms::schema::{Compiled, Schema, Section};
use crate::kit::{
    auth::{self, Caller},
    db::Db,
    events,
    mcp::{internal, refused},
    members::{self, InviteInfo, Member, MemberUpdate, Role},
    storage::LocalStorage,
};

pub mod schema;

pub const MIGRATION_SQL: &str = "
CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    schema_json TEXT,
    preview_token TEXT,
    revalidate_url TEXT,
    revalidate_secret TEXT
);
INSERT OR IGNORE INTO settings (id) VALUES (1);

CREATE TABLE IF NOT EXISTS entries (
    version TEXT NOT NULL CHECK (version IN ('draft', 'live')),
    slug TEXT NOT NULL,
    sections TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    PRIMARY KEY (version, slug)
);

CREATE TABLE IF NOT EXISTS snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reason TEXT NOT NULL CHECK (reason IN ('publish', 'rollback')),
    entries TEXT NOT NULL,
    entry_count INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY,
    src TEXT NOT NULL,
    pathname TEXT NOT NULL,
    content_type TEXT NOT NULL,
    size INTEGER NOT NULL,
    width INTEGER,
    height INTEGER,
    blur_data_url TEXT,
    alt TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_media_created ON media (created_at DESC);
";

const MEDIA_TYPES: &[(&str, &str)] = &[
    ("image/jpeg", ".jpg"),
    ("image/png", ".png"),
    ("image/webp", ".webp"),
    ("image/avif", ".avif"),
    ("image/gif", ".gif"),
];

/// Shared state for HTTP handlers and MCP tool invocations.
#[derive(Clone)]
pub struct Cms {
    pub db: Db,
    pub http: reqwest::Client,
    pub storage: LocalStorage,
    pub base_url: String,
    pub data_dir: PathBuf,
    pub skills: Option<Arc<SkillCatalog>>,
}

#[derive(Clone, Copy, Default, PartialEq, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub enum Version {
    Draft,
    #[default]
    Live,
}

impl Version {
    fn as_str(self) -> &'static str {
        match self {
            Version::Draft => "draft",
            Version::Live => "live",
        }
    }
}

#[derive(Deserialize, JsonSchema)]
pub struct ListParams {
    /// "live" (default) or "draft".
    #[serde(default)]
    version: Version,
}

#[derive(Deserialize, JsonSchema)]
pub struct GetParams {
    /// A global's slug, e.g. "home", or a collection item as "<collection>/<name>", e.g. "blog/hello".
    slug: String,
    /// "live" (default) or "draft".
    #[serde(default)]
    version: Version,
}

#[derive(Deserialize, JsonSchema)]
pub struct UpdateParams {
    /// A global's slug, e.g. "home", or a collection item as "<collection>/<name>", e.g. "blog/hello".
    slug: String,
    /// "draft" or "live". A live write changes only live; ask the user whether to apply it to draft too.
    version: Version,
    /// The entry's sections in page order; replaces the existing ones. Each must match its JSON Schema from schema_get.
    sections: Vec<Section>,
}

#[derive(Deserialize, JsonSchema)]
pub struct DeleteParams {
    /// The entry's slug.
    slug: String,
    /// "draft" or "live". Deletes only this version.
    version: Version,
}

#[derive(Deserialize, JsonSchema)]
pub struct RollbackParams {
    /// A snapshot id from snapshots_list.
    snapshot: i64,
}

#[derive(Deserialize, JsonSchema)]
pub struct MediaAddParams {
    /// Where the file is served, e.g. https://<cms>/media/<file>.
    src: String,
    /// The storage key, to delete the file later.
    pathname: String,
    content_type: String,
    size: i64,
    width: Option<i32>,
    height: Option<i32>,
    blur_data_url: Option<String>,
    #[serde(default)]
    alt: String,
}

#[derive(Deserialize, JsonSchema)]
pub struct MediaDeleteParams {
    /// A media id from media_list.
    id: String,
}

#[derive(Deserialize, JsonSchema)]
pub struct PushParams {
    /// The schema, as written by the site's `pnpm schema`.
    schema: Schema,
}

#[derive(Deserialize, JsonSchema)]
pub struct InviteCreateParams {
    /// "editor" (draft, publish, media) or "admin" (also manages schema and members).
    role: Role,
    /// Optional non-PII display label (e.g. "Editor 1" or "Agency").
    #[serde(default)]
    label: String,
    /// Lifetime in hours (1..720, default 72).
    #[serde(default = "default_invite_ttl")]
    ttl_hours: i64,
}

fn default_invite_ttl() -> i64 {
    72
}

#[derive(Deserialize, JsonSchema)]
pub struct InviteRedeemParams {
    /// The one-time invite token from an admin.
    token: String,
}

#[derive(Deserialize, JsonSchema)]
pub struct InviteRevokeParams {
    /// An open invite id from members_list.
    id: String,
}

#[derive(Deserialize, JsonSchema)]
pub struct MemberRoleParams {
    /// The member's OAuth issuer (`iss`) from members_list.
    iss: String,
    /// The member's OAuth subject (`sub`) from members_list.
    sub: String,
    /// New role: "editor" or "admin".
    role: Role,
}

#[derive(Deserialize, JsonSchema)]
pub struct MemberRevokeParams {
    /// The member's OAuth issuer (`iss`) from members_list.
    iss: String,
    /// The member's OAuth subject (`sub`) from members_list.
    sub: String,
}

#[derive(Clone, Deserialize, Serialize, JsonSchema)]
pub struct Entry {
    pub slug: String,
    pub sections: Value,
    pub updated_at: String,
    pub updated_by: String,
}

#[derive(Serialize, JsonSchema)]
pub struct Listed {
    slug: String,
    updated_at: String,
    updated_by: String,
}

#[derive(Serialize, JsonSchema)]
pub struct Entries {
    entries: Vec<Listed>,
}

#[derive(Serialize, JsonSchema)]
pub struct Pushed {
    sections: usize,
    globals: usize,
    collections: usize,
    /// Entries that do not match the new schema; each must be fixed on its next save.
    invalid: Vec<Invalid>,
}

#[derive(Serialize, JsonSchema)]
pub struct Published {
    entries: usize,
    snapshot: i64,
    event_id: String,
    site_refreshed: bool,
}

#[derive(Serialize, JsonSchema)]
pub struct RolledBack {
    entries: usize,
    snapshot: i64,
    event_id: String,
    site_refreshed: bool,
}

#[derive(Serialize, JsonSchema)]
pub struct Snapshot {
    id: i64,
    reason: String,
    created_at: String,
    created_by: String,
    entries: i64,
}

#[derive(Serialize, JsonSchema)]
pub struct Snapshots {
    snapshots: Vec<Snapshot>,
}

#[derive(Serialize, JsonSchema)]
pub struct Media {
    id: String,
    src: String,
    pathname: String,
    content_type: String,
    size: i64,
    width: Option<i64>,
    height: Option<i64>,
    #[serde(rename = "blurDataURL")]
    blur_data_url: Option<String>,
    alt: String,
    created_at: String,
}

#[derive(Serialize, JsonSchema)]
pub struct MediaList {
    media: Vec<Media>,
}

#[derive(Serialize, JsonSchema)]
pub struct MediaDeleted {
    pathname: String,
}

#[derive(Serialize, JsonSchema)]
pub struct Change {
    slug: String,
    status: String,
    draft_updated_at: Option<String>,
    live_updated_at: Option<String>,
}

#[derive(Serialize, JsonSchema)]
pub struct Changes {
    changes: Vec<Change>,
}

#[derive(Serialize, JsonSchema)]
pub struct Preview {
    token: String,
}

#[derive(Serialize, JsonSchema)]
pub struct Reset {
    entries: usize,
}

#[derive(Serialize, JsonSchema)]
pub struct Invalid {
    pub slug: String,
    pub version: String,
    pub problems: Vec<String>,
}

#[derive(Serialize, JsonSchema)]
pub struct Members {
    members: Vec<Member>,
    invites: Vec<InviteInfo>,
}

#[derive(Serialize, JsonSchema)]
pub struct InviteCreated {
    invite: InviteInfo,
    /// One-time token. Shown once — share via /admin?invite=<token> or pass to invite_redeem.
    token: String,
}

#[derive(Serialize, JsonSchema)]
pub struct InviteRedeemed {
    member: Member,
}

#[derive(Serialize, JsonSchema)]
pub struct BackupResult {
    path: String,
    size_bytes: u64,
}

struct Access<'a> {
    caller: &'a Caller,
    role: Option<Role>,
}

impl Access<'_> {
    fn require(&self, role: Role, action: &str) -> Result<(), ErrorData> {
        if self.role >= Some(role) {
            return Ok(());
        }
        let who = match role {
            Role::Editor => "members",
            Role::Admin => "admins",
        };
        Err(refused(format!(
            "Only {who} can {action}. An admin can create a one-time invite with invite_create."
        )))
    }

    fn read(&self, version: Version) -> Result<(), ErrorData> {
        match version {
            Version::Live => Ok(()),
            Version::Draft => self.require(Role::Editor, "read the draft"),
        }
    }
}

#[tool_handler]
impl ServerHandler for Cms {
    fn get_info(&self) -> ServerConfig {
        let caps = if self.skills.is_some() {
            ServerCapabilities::builder()
                .enable_tools()
                .enable_resources()
                .enable_skills_with_directory_read()
                .build()
        } else {
            ServerCapabilities::builder().enable_tools().build()
        };
        ServerConfig::new(caps)
            .with_server_info(Implementation::new("headcode", env!("CARGO_PKG_VERSION")))
            .with_instructions(
                "Headcode CMS (single-tenant on mstack). Call schema_get first. \
                 Read the shipped MCP skills (editorial, publish, admin) for workflows. \
                 Write to draft unless the user asks for live. Everyone signed in can read live; \
                 draft and writes require membership (redeem a one-time token via invite_redeem).",
            )
    }

    async fn list_skills(
        &self,
        _request: Option<PaginatedRequestParams>,
        _context: RequestContext<RoleServer>,
    ) -> Result<ListSkillsResult, ErrorData> {
        Ok(self
            .skills
            .as_ref()
            .map_or_else(ListSkillsResult::default, |s| s.list_skills()))
    }

    async fn get_skill(
        &self,
        request: GetSkillRequestParams,
        _context: RequestContext<RoleServer>,
    ) -> Result<GetSkillResult, ErrorData> {
        self.skills
            .as_ref()
            .ok_or_else(|| ErrorData::resource_not_found(request.uri.clone(), None))?
            .get_skill(&request.uri)
    }

    async fn read_resource_directory(
        &self,
        request: ReadResourceDirectoryRequestParams,
        _context: RequestContext<RoleServer>,
    ) -> Result<ReadResourceDirectoryResult, ErrorData> {
        self.skills
            .as_ref()
            .ok_or_else(|| ErrorData::resource_not_found(request.uri.clone(), None))?
            .read_resource_directory(&request.uri)
    }

    async fn list_resources(
        &self,
        _request: Option<PaginatedRequestParams>,
        _context: RequestContext<RoleServer>,
    ) -> Result<ListResourcesResult, ErrorData> {
        let items = self
            .skills
            .as_ref()
            .map_or_else(Vec::new, |s| s.resources());
        Ok(ListResourcesResult::with_all_items(items))
    }

    async fn read_resource(
        &self,
        request: ReadResourceRequestParams,
        _context: RequestContext<RoleServer>,
    ) -> Result<ReadResourceResponse, ErrorData> {
        self.skills
            .as_ref()
            .and_then(|s| s.read_resource(&request.uri))
            .map(Into::into)
            .ok_or_else(|| ErrorData::resource_not_found(request.uri, None))
    }
}

#[tool_router]
impl Cms {
    #[tool(
        description = "Get the site's schema: globals, collections and the JSON Schema of each section.",
        annotations(read_only_hint = true)
    )]
    async fn schema_get(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Schema>, ErrorData> {
        let _access = self.access(&parts).await?;
        let conn = self.db.connect().map_err(internal)?;
        let schema = load_schema(&conn).await?;
        Ok(Json(schema.schema().clone()))
    }

    #[tool(
        description = "Replace the site's schema. Admins only. Saved even if existing entries do not match; they are listed and must be fixed on next save.",
        annotations(destructive_hint = true, idempotent_hint = true)
    )]
    async fn schema_push(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<PushParams>,
    ) -> Result<Json<Pushed>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Admin, "push the schema")?;
        let schema = params.schema.compile().map_err(|problems| {
            refused(format!("The schema is invalid:\n{}", problems.join("\n")))
        })?;
        let invalid = push_schema(&self.db, &schema, &access.caller.sub)
            .await
            .map_err(internal)?;
        let pushed = schema.schema();
        Ok(Json(Pushed {
            sections: pushed.sections.len(),
            globals: pushed.globals.len(),
            collections: pushed.collections.len(),
            invalid,
        }))
    }

    #[tool(
        description = "List entries without their sections; get one with entry_get.",
        annotations(read_only_hint = true)
    )]
    async fn entries_list(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<ListParams>,
    ) -> Result<Json<Entries>, ErrorData> {
        let access = self.access(&parts).await?;
        access.read(params.version)?;
        let conn = self.db.connect().map_err(internal)?;
        let entries = list_entries_summary(&conn, params.version)
            .await
            .map_err(internal)?;
        Ok(Json(Entries { entries }))
    }

    #[tool(
        description = "Get one entry with its sections.",
        annotations(read_only_hint = true)
    )]
    async fn entry_get(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<GetParams>,
    ) -> Result<Json<Entry>, ErrorData> {
        let access = self.access(&parts).await?;
        access.read(params.version)?;
        let conn = self.db.connect().map_err(internal)?;
        fetch_entry(&conn, params.version.as_str(), &params.slug)
            .await
            .map_err(internal)?
            .map(Json)
            .ok_or_else(|| {
                ErrorData::invalid_params(
                    format!("No entry {} in {}.", params.slug, params.version.as_str()),
                    None,
                )
            })
    }

    #[tool(
        description = "Create or replace an entry in draft or live. Writes only the given version. Sections must match the schema.",
        annotations(destructive_hint = true, idempotent_hint = true)
    )]
    async fn entry_update(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<UpdateParams>,
    ) -> Result<Json<Entry>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "change entries")?;
        let conn = self.db.connect().map_err(internal)?;
        let schema = load_schema(&conn).await?;
        let mut sections = params.sections;
        let problems = schema.check(&params.slug, &sections);
        if !problems.is_empty() {
            return Err(refused(format!(
                "The entry does not match the schema:\n{}",
                problems.join("\n")
            )));
        }
        schema::assign_ids(&mut sections);
        let sections_val = serde_json::to_value(&sections).map_err(internal)?;
        let sections_str = serde_json::to_string(&sections_val).map_err(internal)?;
        let now = Utc::now().to_rfc3339();

        conn.execute(
            "INSERT INTO entries (version, slug, sections, updated_at, updated_by) \
             VALUES (?1, ?2, ?3, ?4, ?5) \
             ON CONFLICT (version, slug) DO UPDATE SET \
               sections = excluded.sections, updated_at = excluded.updated_at, updated_by = excluded.updated_by",
            (
                params.version.as_str(),
                params.slug.as_str(),
                sections_str.as_str(),
                now.as_str(),
                access.caller.sub.as_str(),
            ),
        )
        .await
        .map_err(internal)?;

        Ok(Json(Entry {
            slug: params.slug,
            sections: sections_val,
            updated_at: now,
            updated_by: access.caller.sub.clone(),
        }))
    }

    #[tool(
        description = "Delete an entry from draft or live. Deletes only the given version.",
        annotations(destructive_hint = true, idempotent_hint = true)
    )]
    async fn entry_delete(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<DeleteParams>,
    ) -> Result<Json<Entries>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "change entries")?;
        let conn = self.db.connect().map_err(internal)?;
        let deleted = conn
            .execute(
                "DELETE FROM entries WHERE version = ?1 AND slug = ?2",
                (params.version.as_str(), params.slug.as_str()),
            )
            .await
            .map_err(internal)?;
        if deleted == 0 {
            return Err(refused(format!(
                "No entry {} in {}.",
                params.slug,
                params.version.as_str()
            )));
        }
        let entries = list_entries_summary(&conn, params.version)
            .await
            .map_err(internal)?;
        Ok(Json(Entries { entries }))
    }

    #[tool(
        description = "Publish: replace live with the whole draft. Refused if a draft entry does not match the schema. Saves live as a snapshot and emits headcode.published.",
        annotations(destructive_hint = true)
    )]
    async fn publish(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Published>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "publish")?;
        let conn = self.db.connect().map_err(internal)?;
        let schema = load_schema(&conn).await?;

        conn.execute("BEGIN CONCURRENT", ())
            .await
            .map_err(internal)?;
        let tx_res: Result<(usize, i64, String, String), ErrorData> = async {
            let draft = fetch_version_entries(&conn, "draft")
                .await
                .map_err(internal)?;
            if draft.is_empty() {
                return Err(refused("The draft is empty; there is nothing to publish."));
            }
            let invalid_entries = invalid(
                &schema,
                draft
                    .iter()
                    .map(|e| (e.slug.clone(), "draft".into(), e.sections.clone()))
                    .collect(),
            );
            if !invalid_entries.is_empty() {
                let lines: Vec<_> = invalid_entries
                    .iter()
                    .map(|i| format!("{}: {}", i.slug, i.problems.join("; ")))
                    .collect();
                return Err(refused(format!(
                    "Not published; these draft entries do not match the schema:\n{}",
                    lines.join("\n")
                )));
            }

            let count = draft.len();
            let snapshot = take_live(&conn, "publish", &access.caller.sub)
                .await
                .map_err(internal)?;
            conn.execute(
                "INSERT INTO entries (version, slug, sections, updated_at, updated_by) \
                 SELECT 'live', slug, sections, updated_at, updated_by FROM entries WHERE version = 'draft'",
                (),
            )
            .await
            .map_err(internal)?;

            let slugs: Vec<&str> = draft.iter().map(|e| e.slug.as_str()).collect();
            let event_data = json!({ "entries": count, "snapshot": snapshot, "slugs": slugs });
            let event_id = events::emit(
                &conn,
                &self.base_url,
                "headcode.published",
                Some(&access.caller.sub),
                event_data.clone(),
            )
            .await
            .map_err(internal)?;
            members::audit(&conn, &access.caller.sub, "publish", event_data.clone())
                .await
                .map_err(internal)?;
            conn.execute("COMMIT", ()).await.map_err(internal)?;

            let payload = events::build_payload(
                &event_id,
                &self.base_url,
                "headcode.published",
                Some(&access.caller.sub),
                &Utc::now().to_rfc3339(),
                event_data,
            );
            Ok((count, snapshot, event_id, payload))
        }
        .await;

        let (entries, snapshot, event_id, payload) = match tx_res {
            Ok(v) => v,
            Err(err) => {
                let _ = conn.execute("ROLLBACK", ()).await;
                return Err(err);
            }
        };

        let site_refreshed = self
            .notify_site(&conn, &event_id, "headcode.published", &payload)
            .await;

        Ok(Json(Published {
            entries,
            snapshot,
            event_id,
            site_refreshed,
        }))
    }

    #[tool(
        description = "List the snapshots of live (the 10 latest), newest first.",
        annotations(read_only_hint = true)
    )]
    async fn snapshots_list(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Snapshots>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "see the snapshots")?;
        let conn = self.db.connect().map_err(internal)?;
        let mut rows = conn
            .query(
                "SELECT id, reason, created_at, created_by, entry_count FROM snapshots ORDER BY id DESC",
                (),
            )
            .await
            .map_err(internal)?;
        let mut snapshots = Vec::new();
        while let Some(row) = rows.next().await.map_err(internal)? {
            snapshots.push(Snapshot {
                id: row.get(0).map_err(internal)?,
                reason: row.get(1).map_err(internal)?,
                created_at: row.get(2).map_err(internal)?,
                created_by: row.get(3).map_err(internal)?,
                entries: row.get(4).map_err(internal)?,
            });
        }
        Ok(Json(Snapshots { snapshots }))
    }

    #[tool(
        description = "Roll back: replace live with a snapshot. Draft is not changed. Saves live as a new snapshot and emits headcode.rolled_back.",
        annotations(destructive_hint = true)
    )]
    async fn rollback(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<RollbackParams>,
    ) -> Result<Json<RolledBack>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "roll back")?;
        let conn = self.db.connect().map_err(internal)?;

        conn.execute("BEGIN CONCURRENT", ())
            .await
            .map_err(internal)?;
        let tx_res: Result<(usize, i64, String, String), ErrorData> = async {
            let mut rows = conn
                .query(
                    "SELECT entries FROM snapshots WHERE id = ?1",
                    [params.snapshot],
                )
                .await
                .map_err(internal)?;
            let Some(row) = rows.next().await.map_err(internal)? else {
                return Err(refused(format!("No snapshot {}.", params.snapshot)));
            };
            let entries_json: String = row.get(0).map_err(internal)?;
            drop(rows);

            let restored_entries: Vec<Entry> =
                serde_json::from_str(&entries_json).map_err(internal)?;

            let snapshot = take_live(&conn, "rollback", &access.caller.sub)
                .await
                .map_err(internal)?;

            for entry in &restored_entries {
                let sections_str = serde_json::to_string(&entry.sections).map_err(internal)?;
                conn.execute(
                    "INSERT INTO entries (version, slug, sections, updated_at, updated_by) \
                     VALUES ('live', ?1, ?2, ?3, ?4)",
                    (
                        entry.slug.as_str(),
                        sections_str.as_str(),
                        entry.updated_at.as_str(),
                        entry.updated_by.as_str(),
                    ),
                )
                .await
                .map_err(internal)?;
            }

            let count = restored_entries.len();
            let event_data =
                json!({ "to": params.snapshot, "snapshot": snapshot, "entries": count });
            let event_id = events::emit(
                &conn,
                &self.base_url,
                "headcode.rolled_back",
                Some(&access.caller.sub),
                event_data.clone(),
            )
            .await
            .map_err(internal)?;
            members::audit(&conn, &access.caller.sub, "rollback", event_data.clone())
                .await
                .map_err(internal)?;
            conn.execute("COMMIT", ()).await.map_err(internal)?;

            let payload = events::build_payload(
                &event_id,
                &self.base_url,
                "headcode.rolled_back",
                Some(&access.caller.sub),
                &Utc::now().to_rfc3339(),
                event_data,
            );
            Ok((count, snapshot, event_id, payload))
        }
        .await;

        let (entries, snapshot, event_id, payload) = match tx_res {
            Ok(v) => v,
            Err(err) => {
                let _ = conn.execute("ROLLBACK", ()).await;
                return Err(err);
            }
        };

        let site_refreshed = self
            .notify_site(&conn, &event_id, "headcode.rolled_back", &payload)
            .await;

        Ok(Json(RolledBack {
            entries,
            snapshot,
            event_id,
            site_refreshed,
        }))
    }

    #[tool(
        description = "What publish would change: entries that differ between draft and live.",
        annotations(read_only_hint = true)
    )]
    async fn changes_list(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Changes>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "see the changes")?;
        let conn = self.db.connect().map_err(internal)?;
        let draft = fetch_version_entries(&conn, "draft")
            .await
            .map_err(internal)?;
        let live = fetch_version_entries(&conn, "live")
            .await
            .map_err(internal)?;
        Ok(Json(Changes {
            changes: compute_changes(draft, live),
        }))
    }

    #[tool(
        description = "Discard the draft: replace it with live. Live is not changed.",
        annotations(destructive_hint = true)
    )]
    async fn draft_reset(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Reset>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "reset the draft")?;
        let conn = self.db.connect().map_err(internal)?;

        conn.execute("BEGIN CONCURRENT", ())
            .await
            .map_err(internal)?;
        let res: Result<usize, ErrorData> = async {
            conn.execute("DELETE FROM entries WHERE version = 'draft'", ())
                .await
                .map_err(internal)?;
            let copied = conn
                .execute(
                    "INSERT INTO entries (version, slug, sections, updated_at, updated_by) \
                     SELECT 'draft', slug, sections, updated_at, updated_by FROM entries WHERE version = 'live'",
                    (),
                )
                .await
                .map_err(internal)? as usize;
            members::audit(
                &conn,
                &access.caller.sub,
                "draft_reset",
                json!({ "entries": copied }),
            )
            .await
            .map_err(internal)?;
            conn.execute("COMMIT", ()).await.map_err(internal)?;
            Ok(copied)
        }
        .await;

        match res {
            Ok(entries) => Ok(Json(Reset { entries })),
            Err(err) => {
                let _ = conn.execute("ROLLBACK", ()).await;
                Err(err)
            }
        }
    }

    #[tool(
        description = "Get the preview token: the site shows the draft at /preview/<token>/<path> to everyone with the link.",
        annotations(read_only_hint = true)
    )]
    async fn preview_link(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Preview>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "see the preview link")?;
        let conn = self.db.connect().map_err(internal)?;
        let mut rows = conn
            .query("SELECT preview_token FROM settings WHERE id = 1", ())
            .await
            .map_err(internal)?;
        let existing: Option<String> = match rows.next().await.map_err(internal)? {
            Some(row) => row.get(0).map_err(internal)?,
            None => None,
        };
        drop(rows);
        let token = if let Some(t) = existing.filter(|s| !s.is_empty()) {
            t
        } else {
            let fresh = new_preview_token();
            conn.execute(
                "UPDATE settings SET preview_token = ?1 WHERE id = 1",
                [fresh.as_str()],
            )
            .await
            .map_err(internal)?;
            fresh
        };
        Ok(Json(Preview { token }))
    }

    #[tool(
        description = "Rotate the preview token: links with the old token stop working.",
        annotations(destructive_hint = true)
    )]
    async fn preview_rotate(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Preview>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "rotate the preview link")?;
        let conn = self.db.connect().map_err(internal)?;
        let fresh = new_preview_token();

        conn.execute("BEGIN CONCURRENT", ())
            .await
            .map_err(internal)?;
        let res: Result<(), ErrorData> = async {
            conn.execute(
                "UPDATE settings SET preview_token = ?1 WHERE id = 1",
                [fresh.as_str()],
            )
            .await
            .map_err(internal)?;
            members::audit(&conn, &access.caller.sub, "preview_rotate", json!({}))
                .await
                .map_err(internal)?;
            conn.execute("COMMIT", ()).await.map_err(internal)?;
            Ok(())
        }
        .await;
        if let Err(err) = res {
            let _ = conn.execute("ROLLBACK", ()).await;
            return Err(err);
        }
        Ok(Json(Preview { token: fresh }))
    }

    #[tool(
        description = "List uploaded files (images), newest first. An image field takes { src, alt, width, height, blurDataURL } from one of them.",
        annotations(read_only_hint = true)
    )]
    async fn media_list(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<MediaList>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "see the media")?;
        let conn = self.db.connect().map_err(internal)?;
        let mut rows = conn
            .query(
                "SELECT id, src, pathname, content_type, size, width, height, blur_data_url, alt, created_at \
                 FROM media ORDER BY created_at DESC",
                (),
            )
            .await
            .map_err(internal)?;
        let mut media = Vec::new();
        while let Some(row) = rows.next().await.map_err(internal)? {
            media.push(Media {
                id: row.get(0).map_err(internal)?,
                src: row.get(1).map_err(internal)?,
                pathname: row.get(2).map_err(internal)?,
                content_type: row.get(3).map_err(internal)?,
                size: row.get(4).map_err(internal)?,
                width: row.get(5).map_err(internal)?,
                height: row.get(6).map_err(internal)?,
                blur_data_url: row.get(7).map_err(internal)?,
                alt: row.get(8).map_err(internal)?,
                created_at: row.get(9).map_err(internal)?,
            });
        }
        Ok(Json(MediaList { media }))
    }

    #[tool(
        description = "Register an external media file in the media list. For binary uploads to local volume, use POST /media.",
        annotations(destructive_hint = false)
    )]
    async fn media_add(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<MediaAddParams>,
    ) -> Result<Json<Media>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "upload media")?;
        let conn = self.db.connect().map_err(internal)?;
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let width = params.width.map(i64::from);
        let height = params.height.map(i64::from);

        conn.execute(
            "INSERT INTO media (id, src, pathname, content_type, size, width, height, blur_data_url, alt, created_at, created_by) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
            (
                id.as_str(),
                params.src.as_str(),
                params.pathname.as_str(),
                params.content_type.as_str(),
                params.size,
                width,
                height,
                params.blur_data_url.as_deref(),
                params.alt.as_str(),
                now.as_str(),
                access.caller.sub.as_str(),
            ),
        )
        .await
        .map_err(internal)?;

        Ok(Json(Media {
            id,
            src: params.src,
            pathname: params.pathname,
            content_type: params.content_type,
            size: params.size,
            width,
            height,
            blur_data_url: params.blur_data_url,
            alt: params.alt,
            created_at: now,
        }))
    }

    #[tool(
        description = "Remove a media file from the list and delete it from local storage.",
        annotations(destructive_hint = true)
    )]
    async fn media_delete(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<MediaDeleteParams>,
    ) -> Result<Json<MediaDeleted>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "delete media")?;
        let conn = self.db.connect().map_err(internal)?;
        let mut rows = conn
            .query(
                "SELECT pathname FROM media WHERE id = ?1",
                [params.id.as_str()],
            )
            .await
            .map_err(internal)?;
        let Some(row) = rows.next().await.map_err(internal)? else {
            return Err(refused(format!("No media {}.", params.id)));
        };
        let pathname: String = row.get(0).map_err(internal)?;
        drop(rows);

        conn.execute("DELETE FROM media WHERE id = ?1", [params.id.as_str()])
            .await
            .map_err(internal)?;
        // Delete local file if it lives in local storage (external URLs are ignored).
        if !pathname.contains("://") && !pathname.starts_with('/') {
            let _ = self.storage.delete(&pathname);
        }
        Ok(Json(MediaDeleted { pathname }))
    }

    #[tool(
        description = "List members (zero-PII iss+sub) and open one-time invitations.",
        annotations(read_only_hint = true)
    )]
    async fn members_list(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Members>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Editor, "see the members")?;
        let conn = self.db.connect().map_err(internal)?;
        let members = members::list_members(&conn).await.map_err(internal)?;
        let invites = members::list_open_invites(&conn).await.map_err(internal)?;
        Ok(Json(Members { members, invites }))
    }

    #[tool(
        description = "Create a one-time invite token for an editor or admin (zero-PII). Admins only. Share /admin?invite=<token> or pass to invite_redeem.",
        annotations(destructive_hint = false)
    )]
    async fn invite_create(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<InviteCreateParams>,
    ) -> Result<Json<InviteCreated>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Admin, "manage members")?;
        let conn = self.db.connect().map_err(internal)?;
        conn.execute("BEGIN CONCURRENT", ())
            .await
            .map_err(internal)?;
        let res = async {
            let (invite, token) = members::create_invite(
                &conn,
                params.role,
                &params.label,
                params.ttl_hours,
                &access.caller.sub,
            )
            .await?;
            conn.execute("COMMIT", ()).await?;
            Ok::<_, anyhow::Error>((invite, token))
        }
        .await;
        match res {
            Ok((invite, token)) => Ok(Json(InviteCreated { invite, token })),
            Err(err) => {
                let _ = conn.execute("ROLLBACK", ()).await;
                Err(internal(err))
            }
        }
    }

    #[tool(
        description = "Redeem a one-time invite token to join this CMS with the invite's role.",
        annotations(destructive_hint = false)
    )]
    async fn invite_redeem(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<InviteRedeemParams>,
    ) -> Result<Json<InviteRedeemed>, ErrorData> {
        let caller = auth::caller(&parts)?;
        let conn = self.db.connect().map_err(internal)?;
        conn.execute("BEGIN CONCURRENT", ())
            .await
            .map_err(internal)?;
        let res = async {
            let redeemed = members::redeem_invite(&conn, caller, &params.token).await?;
            conn.execute("COMMIT", ()).await?;
            Ok::<_, anyhow::Error>(redeemed)
        }
        .await;
        match res {
            Ok(Some(member)) => {
                if member.role == Role::Admin {
                    let _ = std::fs::remove_file(self.data_dir.join("bootstrap-invite.txt"));
                }
                Ok(Json(InviteRedeemed { member }))
            }
            Ok(None) => Err(refused("Invalid, expired, or already used invite token.")),
            Err(err) => {
                let _ = conn.execute("ROLLBACK", ()).await;
                Err(internal(err))
            }
        }
    }

    #[tool(
        description = "Cancel an open one-time invite by id. Admins only.",
        annotations(destructive_hint = true, idempotent_hint = true)
    )]
    async fn invite_revoke(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<InviteRevokeParams>,
    ) -> Result<Json<Members>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Admin, "manage members")?;
        let conn = self.db.connect().map_err(internal)?;
        let removed = members::revoke_invite(&conn, &params.id, &access.caller.sub)
            .await
            .map_err(internal)?;
        if !removed {
            return Err(refused(format!("No open invite {}.", params.id)));
        }
        let members = members::list_members(&conn).await.map_err(internal)?;
        let invites = members::list_open_invites(&conn).await.map_err(internal)?;
        Ok(Json(Members { members, invites }))
    }

    #[tool(
        description = "Change an existing member's role (editor or admin). Admins only. Refuses to demote the last admin.",
        annotations(destructive_hint = true, idempotent_hint = true)
    )]
    async fn member_role(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<MemberRoleParams>,
    ) -> Result<Json<Members>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Admin, "manage members")?;
        let conn = self.db.connect().map_err(internal)?;
        conn.execute("BEGIN CONCURRENT", ())
            .await
            .map_err(internal)?;
        let res: Result<MemberUpdate, ErrorData> = async {
            let current = members::role(&conn, access.caller)
                .await
                .map_err(internal)?;
            Access {
                caller: access.caller,
                role: current,
            }
            .require(Role::Admin, "manage members")?;
            let status = members::set_role(
                &conn,
                &params.iss,
                &params.sub,
                params.role,
                &access.caller.sub,
            )
            .await
            .map_err(internal)?;
            if status == MemberUpdate::Updated {
                conn.execute("COMMIT", ()).await.map_err(internal)?;
            } else {
                let _ = conn.execute("ROLLBACK", ()).await;
            }
            Ok(status)
        }
        .await;

        match res {
            Ok(MemberUpdate::Updated) => {
                let members = members::list_members(&conn).await.map_err(internal)?;
                let invites = members::list_open_invites(&conn).await.map_err(internal)?;
                Ok(Json(Members { members, invites }))
            }
            Ok(MemberUpdate::NotFound) => {
                Err(refused(format!("Member {} is not found.", params.sub)))
            }
            Ok(MemberUpdate::LastAdmin) => Err(refused(
                "At least one admin is required; promote another member first.",
            )),
            Err(err) => {
                let _ = conn.execute("ROLLBACK", ()).await;
                Err(err)
            }
        }
    }

    #[tool(
        description = "Remove a member by iss and sub. Admins only. Refuses to remove the last admin.",
        annotations(destructive_hint = true, idempotent_hint = true)
    )]
    async fn member_revoke(
        &self,
        Extension(parts): Extension<Parts>,
        Parameters(params): Parameters<MemberRevokeParams>,
    ) -> Result<Json<Members>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Admin, "manage members")?;
        let conn = self.db.connect().map_err(internal)?;
        conn.execute("BEGIN CONCURRENT", ())
            .await
            .map_err(internal)?;
        let res: Result<MemberUpdate, ErrorData> = async {
            let current = members::role(&conn, access.caller)
                .await
                .map_err(internal)?;
            Access {
                caller: access.caller,
                role: current,
            }
            .require(Role::Admin, "manage members")?;
            let status =
                members::revoke_member(&conn, &params.iss, &params.sub, &access.caller.sub)
                    .await
                    .map_err(internal)?;
            if status == MemberUpdate::Updated {
                conn.execute("COMMIT", ()).await.map_err(internal)?;
            } else {
                let _ = conn.execute("ROLLBACK", ()).await;
            }
            Ok(status)
        }
        .await;

        match res {
            Ok(MemberUpdate::Updated) => {
                let members = members::list_members(&conn).await.map_err(internal)?;
                let invites = members::list_open_invites(&conn).await.map_err(internal)?;
                Ok(Json(Members { members, invites }))
            }
            Ok(MemberUpdate::NotFound) => {
                Err(refused(format!("Member {} is not found.", params.sub)))
            }
            Ok(MemberUpdate::LastAdmin) => Err(refused(
                "At least one admin is required; promote another member first.",
            )),
            Err(err) => {
                let _ = conn.execute("ROLLBACK", ()).await;
                Err(err)
            }
        }
    }

    #[tool(
        description = "Create a consistent online Turso backup snapshot using VACUUM INTO. Admins only.",
        annotations(read_only_hint = false)
    )]
    async fn backup_snapshot(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<BackupResult>, ErrorData> {
        let access = self.access(&parts).await?;
        access.require(Role::Admin, "create backups")?;
        let ts = Utc::now().format("%Y%m%dT%H%M%SZ");
        let dest = self.data_dir.join("backups").join(format!("snap-{ts}.db"));
        let size_bytes = self.db.backup_to(&dest).await.map_err(internal)?;
        Ok(Json(BackupResult {
            path: dest.display().to_string(),
            size_bytes,
        }))
    }
}

impl Cms {
    async fn access<'a>(&self, parts: &'a Parts) -> Result<Access<'a>, ErrorData> {
        let caller = auth::caller(parts)?;
        let conn = self.db.connect().map_err(internal)?;
        let role = members::role(&conn, caller).await.map_err(internal)?;
        Ok(Access { caller, role })
    }

    async fn notify_site(
        &self,
        conn: &Connection,
        event_id: &str,
        topic: &str,
        payload: &str,
    ) -> bool {
        let from_db = async {
            let mut rows = conn
                .query(
                    "SELECT revalidate_url, revalidate_secret FROM settings WHERE id = 1",
                    (),
                )
                .await
                .ok()?;
            let row = rows.next().await.ok()??;
            let url: Option<String> = row.get(0).ok()?;
            let secret: Option<String> = row.get(1).ok()?;
            Some((url?, secret?))
        }
        .await;

        let target = from_db.or_else(|| {
            let url = std::env::var("HEADCODE_REVALIDATE_URL").ok()?;
            let secret = std::env::var("HEADCODE_REVALIDATE_SECRET").ok()?;
            (!url.is_empty() && !secret.is_empty()).then_some((url, secret))
        });

        let Some((url, secret)) = target else {
            return false;
        };
        events::deliver_once(
            &self.http,
            &url,
            &secret,
            event_id,
            &self.base_url,
            topic,
            payload,
        )
        .await
    }
}

#[derive(Deserialize)]
pub struct LiveQuery {
    prefix: Option<String>,
}

/// `GET /live?prefix=blog/`: public live entries with their sections.
pub async fn live_list(State(cms): State<Cms>, Query(query): Query<LiveQuery>) -> Response {
    let prefix = query.prefix.unwrap_or_default();
    let conn = match cms.db.connect() {
        Ok(c) => c,
        Err(err) => return server_error(err),
    };
    match fetch_entries_prefix(&conn, "live", &prefix).await {
        Ok(entries) => axum::Json(json!({ "entries": entries })).into_response(),
        Err(err) => server_error(err),
    }
}

/// `GET /live/{*slug}`: one public live entry, or 404.
pub async fn live_get(State(cms): State<Cms>, Path(slug): Path<String>) -> Response {
    let conn = match cms.db.connect() {
        Ok(c) => c,
        Err(err) => return server_error(err),
    };
    match fetch_entry(&conn, "live", &slug).await {
        Ok(Some(entry)) => axum::Json(entry).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(err) => server_error(err),
    }
}

/// `GET /draft?prefix=` with `x-headcode-preview: <token>`.
pub async fn draft_list(
    State(cms): State<Cms>,
    headers: HeaderMap,
    Query(query): Query<LiveQuery>,
) -> Response {
    let conn = match cms.db.connect() {
        Ok(c) => c,
        Err(err) => return server_error(err),
    };
    match preview_allowed(&conn, &headers).await {
        Ok(true) => {}
        Ok(false) => return no_store(StatusCode::UNAUTHORIZED.into_response()),
        Err(err) => return server_error(err),
    }
    match fetch_entries_prefix(&conn, "draft", &query.prefix.unwrap_or_default()).await {
        Ok(entries) => no_store(axum::Json(json!({ "entries": entries })).into_response()),
        Err(err) => server_error(err),
    }
}

/// `GET /draft/{*slug}` with `x-headcode-preview: <token>`.
pub async fn draft_get(
    State(cms): State<Cms>,
    Path(slug): Path<String>,
    headers: HeaderMap,
) -> Response {
    let conn = match cms.db.connect() {
        Ok(c) => c,
        Err(err) => return server_error(err),
    };
    match preview_allowed(&conn, &headers).await {
        Ok(true) => {}
        Ok(false) => return no_store(StatusCode::UNAUTHORIZED.into_response()),
        Err(err) => return server_error(err),
    }
    match fetch_entry(&conn, "draft", &slug).await {
        Ok(Some(entry)) => no_store(axum::Json(entry).into_response()),
        Ok(None) => no_store(StatusCode::NOT_FOUND.into_response()),
        Err(err) => server_error(err),
    }
}

/// `GET /media/{file}`: serves an uploaded image from local storage with immutable caching.
pub async fn media_get(State(cms): State<Cms>, Path(file): Path<String>) -> Response {
    let Some(content_type) = MEDIA_TYPES
        .iter()
        .find(|(_, ext)| file.ends_with(ext))
        .map(|(ct, _)| *ct)
    else {
        return StatusCode::NOT_FOUND.into_response();
    };
    match cms.storage.get(&file) {
        Ok(Some(bytes)) => {
            let mut resp = (StatusCode::OK, bytes).into_response();
            if let Ok(ct) = HeaderValue::from_str(content_type) {
                resp.headers_mut().insert(header::CONTENT_TYPE, ct);
            }
            resp.headers_mut().insert(
                header::CACHE_CONTROL,
                HeaderValue::from_static("public, max-age=31536000, immutable"),
            );
            resp
        }
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::BAD_REQUEST.into_response(),
    }
}

/// `POST /media`: authenticated binary upload (Editor+), stored in local volume and indexed in DB.
pub async fn media_upload(
    State(cms): State<Cms>,
    axum::Extension(caller): axum::Extension<Caller>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let conn = match cms.db.connect() {
        Ok(c) => c,
        Err(err) => return server_error(err),
    };
    match members::role(&conn, &caller).await {
        Ok(Some(Role::Editor | Role::Admin)) => {}
        Ok(None) => {
            return (
                StatusCode::FORBIDDEN,
                axum::Json(json!({ "error": "Only members can upload media." })),
            )
                .into_response();
        }
        Err(err) => return server_error(err),
    }

    let raw_ct = headers
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .map(|v| {
            v.split(';')
                .next()
                .unwrap_or("")
                .trim()
                .to_ascii_lowercase()
        })
        .unwrap_or_default();
    let Some(&(content_type, ext)) = MEDIA_TYPES.iter().find(|(ct, _)| *ct == raw_ct) else {
        return (
            StatusCode::BAD_REQUEST,
            axum::Json(json!({ "error": "Upload a JPEG, PNG, WebP, AVIF or GIF image." })),
        )
            .into_response();
    };
    if body.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            axum::Json(json!({ "error": "Empty file." })),
        )
            .into_response();
    }

    let alt = headers
        .get("x-media-alt")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_string();
    let width = headers
        .get("x-media-width")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.parse::<i64>().ok());
    let height = headers
        .get("x-media-height")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.parse::<i64>().ok());
    let blur_data_url = headers
        .get("x-media-blur")
        .and_then(|v| v.to_str().ok())
        .filter(|v| !v.is_empty())
        .map(ToString::to_string);

    let id = Uuid::new_v4().to_string();
    let pathname = format!("{id}{ext}");
    let src = format!("{}/media/{pathname}", cms.base_url);
    let size = body.len() as i64;
    let now = Utc::now().to_rfc3339();

    if let Err(err) = cms.storage.put(&pathname, &body) {
        return server_error(err);
    }

    let inserted = conn
        .execute(
            "INSERT INTO media (id, src, pathname, content_type, size, width, height, blur_data_url, alt, created_at, created_by) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
            (
                id.as_str(),
                src.as_str(),
                pathname.as_str(),
                content_type,
                size,
                width,
                height,
                blur_data_url.as_deref(),
                alt.as_str(),
                now.as_str(),
                caller.sub.as_str(),
            ),
        )
        .await;

    if let Err(err) = inserted {
        let _ = cms.storage.delete(&pathname);
        return server_error(err);
    }

    (
        StatusCode::CREATED,
        axum::Json(Media {
            id,
            src,
            pathname,
            content_type: content_type.into(),
            size,
            width,
            height,
            blur_data_url,
            alt,
            created_at: now,
        }),
    )
        .into_response()
}

fn no_store(mut resp: Response) -> Response {
    resp.headers_mut().insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("private, no-store"),
    );
    resp
}

async fn preview_allowed(conn: &Connection, headers: &HeaderMap) -> Result<bool> {
    let Some(given) = headers
        .get("x-headcode-preview")
        .and_then(|value| value.to_str().ok())
    else {
        return Ok(false);
    };
    let mut rows = conn
        .query("SELECT preview_token FROM settings WHERE id = 1", ())
        .await?;
    let stored: Option<String> = match rows.next().await? {
        Some(row) => row.get(0)?,
        None => None,
    };
    Ok(stored.is_some_and(|token| constant_time_eq(token.as_bytes(), given.as_bytes())))
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn server_error(error: impl std::fmt::Display) -> Response {
    tracing::error!(%error, "internal error");
    StatusCode::INTERNAL_SERVER_ERROR.into_response()
}

pub async fn load_schema(conn: &Connection) -> Result<Compiled, ErrorData> {
    let mut rows = conn
        .query("SELECT schema_json FROM settings WHERE id = 1", ())
        .await
        .map_err(internal)?;
    let raw: Option<String> = match rows.next().await.map_err(internal)? {
        Some(row) => row.get(0).map_err(internal)?,
        None => None,
    };
    let Some(raw) = raw else {
        return Err(refused(
            "This site has no schema yet; an admin pushes one with schema_push.",
        ));
    };
    let schema: Schema = serde_json::from_str(&raw).map_err(internal)?;
    schema
        .compile()
        .map_err(|problems| internal(problems.join("; ")))
}

/// Saves the schema and returns entries that do not match it.
pub async fn push_schema(db: &Db, schema: &Compiled, actor: &str) -> Result<Vec<Invalid>> {
    let pushed = schema.schema();
    let schema_json = serde_json::to_string(pushed)?;
    let conn = db.connect()?;
    conn.execute("BEGIN CONCURRENT", ()).await?;
    let tx_res: Result<()> = async {
        conn.execute(
            "UPDATE settings SET schema_json = ?1 WHERE id = 1",
            [schema_json.as_str()],
        )
        .await?;
        members::audit(
            &conn,
            actor,
            "schema_push",
            json!({
                "sections": pushed.sections.keys().collect::<Vec<_>>(),
                "globals": pushed.globals.iter().map(|g| &g.slug).collect::<Vec<_>>(),
                "collections": pushed.collections.iter().map(|c| &c.slug).collect::<Vec<_>>(),
            }),
        )
        .await?;
        conn.execute("COMMIT", ()).await?;
        Ok(())
    }
    .await;
    if let Err(err) = tx_res {
        let _ = conn.execute("ROLLBACK", ()).await;
        return Err(err);
    }

    let mut rows = conn
        .query(
            "SELECT slug, version, sections FROM entries ORDER BY slug, version",
            (),
        )
        .await?;
    let mut all = Vec::new();
    while let Some(row) = rows.next().await? {
        let slug: String = row.get(0)?;
        let version: String = row.get(1)?;
        let sections_str: String = row.get(2)?;
        let sections: Value = serde_json::from_str(&sections_str)?;
        all.push((slug, version, sections));
    }
    Ok(invalid(schema, all))
}

async fn list_entries_summary(conn: &Connection, version: Version) -> Result<Vec<Listed>> {
    let mut rows = conn
        .query(
            "SELECT slug, updated_at, updated_by FROM entries WHERE version = ?1 ORDER BY slug",
            [version.as_str()],
        )
        .await?;
    let mut entries = Vec::new();
    while let Some(row) = rows.next().await? {
        entries.push(Listed {
            slug: row.get(0)?,
            updated_at: row.get(1)?,
            updated_by: row.get(2)?,
        });
    }
    Ok(entries)
}

async fn fetch_entry(conn: &Connection, version: &str, slug: &str) -> Result<Option<Entry>> {
    let mut rows = conn
        .query(
            "SELECT slug, sections, updated_at, updated_by FROM entries WHERE version = ?1 AND slug = ?2",
            (version, slug),
        )
        .await?;
    let Some(row) = rows.next().await? else {
        return Ok(None);
    };
    let sections_str: String = row.get(1)?;
    Ok(Some(Entry {
        slug: row.get(0)?,
        sections: serde_json::from_str(&sections_str)?,
        updated_at: row.get(2)?,
        updated_by: row.get(3)?,
    }))
}

async fn fetch_version_entries(conn: &Connection, version: &str) -> Result<Vec<Entry>> {
    fetch_entries_prefix(conn, version, "").await
}

async fn fetch_entries_prefix(
    conn: &Connection,
    version: &str,
    prefix: &str,
) -> Result<Vec<Entry>> {
    let mut rows = if prefix.is_empty() {
        conn.query(
            "SELECT slug, sections, updated_at, updated_by FROM entries WHERE version = ?1 ORDER BY slug",
            [version],
        )
        .await?
    } else {
        conn.query(
            "SELECT slug, sections, updated_at, updated_by FROM entries \
             WHERE version = ?1 AND substr(slug, 1, length(?2)) = ?2 ORDER BY slug",
            (version, prefix),
        )
        .await?
    };
    let mut entries = Vec::new();
    while let Some(row) = rows.next().await? {
        let sections_str: String = row.get(1)?;
        entries.push(Entry {
            slug: row.get(0)?,
            sections: serde_json::from_str(&sections_str)?,
            updated_at: row.get(2)?,
            updated_by: row.get(3)?,
        });
    }
    Ok(entries)
}

/// Saves live as a snapshot (keeping the 10 latest) and empties live.
async fn take_live(conn: &Connection, reason: &str, actor: &str) -> Result<i64> {
    let live = fetch_version_entries(conn, "live").await?;
    let count = live.len() as i64;
    let payload = serde_json::to_string(&live)?;
    let now = Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO snapshots (reason, entries, entry_count, created_at, created_by) \
         VALUES (?1, ?2, ?3, ?4, ?5)",
        (reason, payload.as_str(), count, now.as_str(), actor),
    )
    .await?;
    let id = conn.last_insert_rowid();

    conn.execute(
        "DELETE FROM snapshots WHERE id NOT IN (SELECT id FROM snapshots ORDER BY id DESC LIMIT 10)",
        (),
    )
    .await?;
    conn.execute("DELETE FROM entries WHERE version = 'live'", ())
        .await?;
    Ok(id)
}

fn new_preview_token() -> String {
    format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple())
}

/// Strips generated section `id`s before diffing draft vs live.
fn normalize_sections(value: &Value) -> Value {
    match value {
        Value::Array(items) => Value::Array(
            items
                .iter()
                .map(|item| match item {
                    Value::Object(map) => {
                        let mut cloned = map.clone();
                        cloned.remove("id");
                        Value::Object(cloned)
                    }
                    other => other.clone(),
                })
                .collect(),
        ),
        other => other.clone(),
    }
}

fn compute_changes(draft: Vec<Entry>, live: Vec<Entry>) -> Vec<Change> {
    let draft_map: HashMap<String, Entry> =
        draft.into_iter().map(|e| (e.slug.clone(), e)).collect();
    let live_map: HashMap<String, Entry> = live.into_iter().map(|e| (e.slug.clone(), e)).collect();
    let slugs: BTreeSet<String> = draft_map.keys().chain(live_map.keys()).cloned().collect();

    let mut changes = Vec::new();
    for slug in slugs {
        match (draft_map.get(&slug), live_map.get(&slug)) {
            (Some(d), None) => changes.push(Change {
                slug,
                status: "new".into(),
                draft_updated_at: Some(d.updated_at.clone()),
                live_updated_at: None,
            }),
            (None, Some(l)) => changes.push(Change {
                slug,
                status: "deleted".into(),
                draft_updated_at: None,
                live_updated_at: Some(l.updated_at.clone()),
            }),
            (Some(d), Some(l)) => {
                if normalize_sections(&d.sections) != normalize_sections(&l.sections) {
                    let status = if l.updated_at > d.updated_at {
                        "live_newer"
                    } else {
                        "changed"
                    };
                    changes.push(Change {
                        slug,
                        status: status.into(),
                        draft_updated_at: Some(d.updated_at.clone()),
                        live_updated_at: Some(l.updated_at.clone()),
                    });
                }
            }
            (None, None) => {}
        }
    }
    changes
}

fn invalid(schema: &Compiled, entries: Vec<(String, String, Value)>) -> Vec<Invalid> {
    entries
        .into_iter()
        .filter_map(|(slug, version, sections)| {
            let problems = match serde_json::from_value::<Vec<Section>>(sections) {
                Ok(sections) => schema.check(&slug, &sections),
                Err(error) => vec![error.to_string()],
            };
            (!problems.is_empty()).then_some(Invalid {
                slug,
                version,
                problems,
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn changes_ignore_section_ids_and_detect_live_newer() {
        let d = Entry {
            slug: "home".into(),
            sections: json!([{ "id": "a", "name": "hero", "data": { "title": "Hi" } }]),
            updated_at: "2026-11-26T10:00:00Z".into(),
            updated_by: "u1".into(),
        };
        let l = Entry {
            slug: "home".into(),
            sections: json!([{ "id": "b", "name": "hero", "data": { "title": "Hi" } }]),
            updated_at: "2026-11-26T11:00:00Z".into(),
            updated_by: "u2".into(),
        };
        assert!(compute_changes(vec![d.clone()], vec![l]).is_empty());

        let l_newer = Entry {
            slug: "home".into(),
            sections: json!([{ "id": "b", "name": "hero", "data": { "title": "Changed" } }]),
            updated_at: "2026-11-26T11:00:00Z".into(),
            updated_by: "u2".into(),
        };
        let diff = compute_changes(vec![d], vec![l_newer]);
        assert_eq!(diff.len(), 1);
        assert_eq!(diff[0].status, "live_newer");
    }
}
