use std::{
    collections::{BTreeSet, HashMap},
    path::PathBuf,
    sync::Arc,
};

use ::http::request::Parts;
use anyhow::Result;
use chrono::Utc;
use rmcp::{
    ErrorData, RoleServer, ServerHandler,
    handler::server::{
        common::Extension,
        skill_catalog::SkillCatalog,
        wrapper::{Json, Parameters},
    },
    model::*,
    service::RequestContext,
    tool, tool_handler, tool_router,
};
use serde_json::{Value, json};
use turso::Connection;
use uuid::Uuid;

use crate::cms::{
    schema::{Compiled, Schema, Section},
    types::*,
};
use crate::kit::{
    audit::{AccessKind, ToolCall},
    auth::{self, Caller},
    db::{self, Db},
    events,
    mcp::{internal, refused},
    members::{self, MemberUpdate, Role},
    storage::LocalStorage,
};

const SERVICE_NAME: &str = "headcode";

pub mod http;
pub mod schema;
pub mod types;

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

struct Access<'a> {
    caller: &'a Caller,
    role: Option<Role>,
    call: ToolCall,
}

impl Access<'_> {
    fn with_target(mut self, target_id: impl Into<String>) -> Self {
        self.call.set_target(target_id);
        self
    }

    fn require(&self, role: Role, action: &str) -> Result<(), ErrorData> {
        if self.role >= Some(role) {
            return Ok(());
        }
        let who = match role {
            Role::Editor => "members",
            Role::Admin => "admins",
        };
        Err(self.call.deny(&format!(
            "Only {who} can {action}. An admin can create a one-time invite with invite_create."
        )))
    }

    fn read(&self, version: Version) -> Result<(), ErrorData> {
        match version {
            Version::Live => Ok(()),
            Version::Draft => self.require(Role::Editor, "read the draft"),
        }
    }

    async fn run<T, F>(self, fut: F) -> Result<T, ErrorData>
    where
        F: std::future::Future<Output = Result<T, ErrorData>>,
    {
        self.call.run(fut).await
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
        let access = self.access(&parts, "schema_get", AccessKind::Read).await?;
        let member = access.role.is_some();
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;
                let mut schema = load_schema(&conn).await?.schema().clone();
                // A template can contain unpublished copy. Only members may read it.
                if !member {
                    for entry in schema.globals.iter_mut().chain(&mut schema.collections) {
                        entry.defaults.clear();
                    }
                }
                Ok(Json(schema))
            })
            .await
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
        let access = self
            .access(&parts, "schema_push", AccessKind::Admin)
            .await?;
        access.require(Role::Admin, "push the schema")?;
        let caller = access.caller;
        access
            .run(async {
                let schema = params.schema.compile().map_err(|problems| {
                    refused(format!("The schema is invalid:\n{}", problems.join("\n")))
                })?;
                let invalid = push_schema(&self.db, &schema, &caller.sub)
                    .await
                    .map_err(internal)?;
                let pushed = schema.schema();
                Ok(Json(Pushed {
                    sections: pushed.sections.len(),
                    globals: pushed.globals.len(),
                    collections: pushed.collections.len(),
                    invalid,
                }))
            })
            .await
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
        let access = self
            .access(&parts, "entries_list", AccessKind::Read)
            .await?;
        access.read(params.version)?;
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;
                let entries = list_entries_summary(&conn, params.version)
                    .await
                    .map_err(internal)?;
                Ok(Json(Entries { entries }))
            })
            .await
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
        let access = self
            .access(&parts, "entry_get", AccessKind::Read)
            .await?
            .with_target(&params.slug);
        access.read(params.version)?;
        access
            .run(async {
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
            })
            .await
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
        let access = self
            .access(&parts, "entry_update", AccessKind::Write)
            .await?
            .with_target(&params.slug);
        access.require(Role::Editor, "change entries")?;
        let caller = access.caller;
        access
            .run(async {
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

                let event = db::transaction(&conn, internal, || async {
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
                            caller.sub.as_str(),
                        ),
                    )
                    .await
                    .map_err(internal)?;
                    if params.version == Version::Live {
                        return self.queue_refresh(&conn, "headcode.live.updated", &caller.sub, json!({ "slug": params.slug })).await.map(Some);
                    }
                    Ok(None)
                }).await?;
                if let Some(id) = event {
                    self.notify_site(&conn, Some(&id)).await;
                }

                Ok(Json(Entry {
                    slug: params.slug,
                    sections: sections_val,
                    updated_at: now,
                    updated_by: caller.sub.clone(),
                }))
            })
            .await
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
        let access = self
            .access(&parts, "entry_delete", AccessKind::Write)
            .await?
            .with_target(&params.slug);
        access.require(Role::Editor, "change entries")?;
        let caller = access.caller;
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;
                let event = db::transaction(&conn, internal, || async {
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
                    if params.version == Version::Live {
                        return self
                            .queue_refresh(
                                &conn,
                                "headcode.live.deleted",
                                &caller.sub,
                                json!({ "slug": params.slug }),
                            )
                            .await
                            .map(Some);
                    }
                    Ok(None)
                })
                .await?;
                if let Some(id) = event {
                    self.notify_site(&conn, Some(&id)).await;
                }

                let entries = list_entries_summary(&conn, params.version)
                    .await
                    .map_err(internal)?;
                Ok(Json(Entries { entries }))
            })
            .await
    }

    #[tool(
        description = "Publish: replace live with the whole draft. Refused if a draft entry does not match the schema. Saves live as a snapshot and emits headcode.published.",
        annotations(destructive_hint = true)
    )]
    async fn publish(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Published>, ErrorData> {
        let access = self.access(&parts, "publish", AccessKind::Write).await?;
        access.require(Role::Editor, "publish")?;
        let caller = access.caller;
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;
                let schema = load_schema(&conn).await?;

                let (entries, snapshot, event_id) = db::transaction(&conn, internal, || async {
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
                    let snapshot = take_live(&conn, "publish", &caller.sub)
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
                    let event_id = self.queue_refresh(&conn, "headcode.published", &caller.sub, event_data.clone()).await?;
                    members::audit(&conn, &caller.sub, "publish", event_data)
                        .await
                        .map_err(internal)?;
                    Ok((count, snapshot, event_id))
                })
                .await?;

                let site_refreshed = self
                    .notify_site(&conn, Some(&event_id))
                    .await;

                Ok(Json(Published {
                    entries,
                    snapshot,
                    event_id,
                    site_refreshed,
                }))
            })
            .await
    }

    #[tool(
        description = "List the snapshots of live (the 10 latest), newest first.",
        annotations(read_only_hint = true)
    )]
    async fn snapshots_list(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Snapshots>, ErrorData> {
        let access = self
            .access(&parts, "snapshots_list", AccessKind::Read)
            .await?;
        access.require(Role::Editor, "see the snapshots")?;
        access
            .run(async {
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
            })
            .await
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
        let access = self
            .access(&parts, "rollback", AccessKind::Write)
            .await?
            .with_target(params.snapshot.to_string());
        access.require(Role::Editor, "roll back")?;
        let caller = access.caller;
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;

                let (entries, snapshot, event_id) = db::transaction(&conn, internal, || async {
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
                    let snapshot = take_live(&conn, "rollback", &caller.sub)
                        .await
                        .map_err(internal)?;

                    for entry in &restored_entries {
                        let sections_str =
                            serde_json::to_string(&entry.sections).map_err(internal)?;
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
                    let event_id = self
                        .queue_refresh(
                            &conn,
                            "headcode.rolled_back",
                            &caller.sub,
                            event_data.clone(),
                        )
                        .await?;
                    members::audit(&conn, &caller.sub, "rollback", event_data)
                        .await
                        .map_err(internal)?;
                    Ok((count, snapshot, event_id))
                })
                .await?;

                let site_refreshed = self.notify_site(&conn, Some(&event_id)).await;

                Ok(Json(RolledBack {
                    entries,
                    snapshot,
                    event_id,
                    site_refreshed,
                }))
            })
            .await
    }

    #[tool(
        description = "What publish would change: entries that differ between draft and live.",
        annotations(read_only_hint = true)
    )]
    async fn changes_list(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Changes>, ErrorData> {
        let access = self
            .access(&parts, "changes_list", AccessKind::Read)
            .await?;
        access.require(Role::Editor, "see the changes")?;
        access
            .run(async {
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
            })
            .await
    }

    #[tool(
        description = "Discard the draft: replace it with live. Live is not changed.",
        annotations(destructive_hint = true)
    )]
    async fn draft_reset(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Reset>, ErrorData> {
        let access = self
            .access(&parts, "draft_reset", AccessKind::Write)
            .await?;
        access.require(Role::Editor, "reset the draft")?;
        let caller = access.caller;
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;

                let entries = db::transaction(&conn, internal, || async {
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
                        &caller.sub,
                        "draft_reset",
                        json!({ "entries": copied }),
                    )
                    .await
                    .map_err(internal)?;
                    Ok(copied)
                })
                .await?;

                Ok(Json(Reset { entries }))
            })
            .await
    }

    #[tool(
        description = "Get the preview token: the site shows the draft at /preview/<token>/<path> to everyone with the link.",
        annotations(read_only_hint = true)
    )]
    async fn preview_link(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Preview>, ErrorData> {
        let access = self
            .access(&parts, "preview_link", AccessKind::Read)
            .await?;
        access.require(Role::Editor, "see the preview link")?;
        access
            .run(async {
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
            })
            .await
    }

    #[tool(
        description = "Rotate the preview token: links with the old token stop working.",
        annotations(destructive_hint = true)
    )]
    async fn preview_rotate(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Preview>, ErrorData> {
        let access = self
            .access(&parts, "preview_rotate", AccessKind::Write)
            .await?;
        access.require(Role::Editor, "rotate the preview link")?;
        let caller = access.caller;
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;
                let fresh = new_preview_token();

                db::transaction(&conn, internal, || async {
                    conn.execute(
                        "UPDATE settings SET preview_token = ?1 WHERE id = 1",
                        [fresh.as_str()],
                    )
                    .await
                    .map_err(internal)?;
                    members::audit(&conn, &caller.sub, "preview_rotate", json!({}))
                        .await
                        .map_err(internal)
                })
                .await?;

                Ok(Json(Preview { token: fresh }))
            })
            .await
    }

    #[tool(
        description = "List uploaded files (images), newest first. An image field takes { src, alt, width, height, blurDataURL } from one of them.",
        annotations(read_only_hint = true)
    )]
    async fn media_list(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<MediaList>, ErrorData> {
        let access = self.access(&parts, "media_list", AccessKind::Read).await?;
        access.require(Role::Editor, "see the media")?;
        access
            .run(async {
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
            })
            .await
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
        let id = Uuid::new_v4().to_string();
        let access = self
            .access(&parts, "media_add", AccessKind::Write)
            .await?
            .with_target(&id);
        access.require(Role::Editor, "upload media")?;
        let caller = access.caller;
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;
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
                        caller.sub.as_str(),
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
            })
            .await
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
        let access = self
            .access(&parts, "media_delete", AccessKind::Write)
            .await?
            .with_target(&params.id);
        access.require(Role::Editor, "delete media")?;
        access
            .run(async {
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
                if !pathname.contains("://") && !pathname.starts_with('/') {
                    let storage = self.storage.clone();
                    let key = pathname.clone();
                    let _ = tokio::task::spawn_blocking(move || storage.delete(&key)).await;
                }
                Ok(Json(MediaDeleted { pathname }))
            })
            .await
    }

    #[tool(
        description = "List members (zero-PII iss+sub) and open one-time invitations.",
        annotations(read_only_hint = true)
    )]
    async fn members_list(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<Members>, ErrorData> {
        let access = self
            .access(&parts, "members_list", AccessKind::Read)
            .await?;
        access.require(Role::Editor, "see the members")?;
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;
                Ok(Json(load_team(&conn).await?))
            })
            .await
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
        let access = self
            .access(&parts, "invite_create", AccessKind::Admin)
            .await?;
        access.require(Role::Admin, "manage members")?;
        let caller = access.caller;
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;
                let (invite, token) = db::transaction(&conn, internal, || async {
                    members::create_invite(
                        &conn,
                        params.role,
                        &params.label,
                        params.ttl_hours,
                        &caller.sub,
                    )
                    .await
                    .map_err(internal)
                })
                .await?;
                Ok(Json(InviteCreated { invite, token }))
            })
            .await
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
        let call = ToolCall::new(
            SERVICE_NAME,
            "invite_redeem",
            AccessKind::Admin,
            caller,
            &parts,
        );
        call.run(async {
            let conn = self.db.connect().map_err(internal)?;
            let redeemed = db::transaction(&conn, internal, || async {
                members::redeem_invite(&conn, caller, &params.token)
                    .await
                    .map_err(internal)?
                    .ok_or_else(|| refused("Invalid, expired, or already used invite token."))
            })
            .await?;
            if redeemed.role == Role::Admin {
                let _ = std::fs::remove_file(self.data_dir.join("bootstrap-invite.txt"));
            }
            Ok(Json(InviteRedeemed { member: redeemed }))
        })
        .await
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
        let access = self
            .access(&parts, "invite_revoke", AccessKind::Admin)
            .await?
            .with_target(&params.id);
        access.require(Role::Admin, "manage members")?;
        let caller = access.caller;
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;
                let removed = members::revoke_invite(&conn, &params.id, &caller.sub)
                    .await
                    .map_err(internal)?;
                if !removed {
                    return Err(refused(format!("No open invite {}.", params.id)));
                }
                Ok(Json(load_team(&conn).await?))
            })
            .await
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
        let access = self
            .access(&parts, "member_role", AccessKind::Admin)
            .await?
            .with_target(&params.sub);
        access.require(Role::Admin, "manage members")?;
        let caller = access.caller;
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;
                db::transaction(&conn, internal, || async {
                    recheck_admin(&conn, caller).await?;
                    check_member_update(
                        members::set_role(
                            &conn,
                            &params.iss,
                            &params.sub,
                            params.role,
                            &caller.sub,
                        )
                        .await
                        .map_err(internal)?,
                        &params.sub,
                    )
                })
                .await?;
                Ok(Json(load_team(&conn).await?))
            })
            .await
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
        let access = self
            .access(&parts, "member_revoke", AccessKind::Admin)
            .await?
            .with_target(&params.sub);
        access.require(Role::Admin, "manage members")?;
        let caller = access.caller;
        access
            .run(async {
                let conn = self.db.connect().map_err(internal)?;
                db::transaction(&conn, internal, || async {
                    recheck_admin(&conn, caller).await?;
                    check_member_update(
                        members::revoke_member(&conn, &params.iss, &params.sub, &caller.sub)
                            .await
                            .map_err(internal)?,
                        &params.sub,
                    )
                })
                .await?;
                Ok(Json(load_team(&conn).await?))
            })
            .await
    }

    #[tool(
        description = "Create a consistent online Turso backup snapshot using VACUUM INTO. Admins only.",
        annotations(read_only_hint = false)
    )]
    async fn backup_snapshot(
        &self,
        Extension(parts): Extension<Parts>,
    ) -> Result<Json<BackupResult>, ErrorData> {
        let access = self
            .access(&parts, "backup_snapshot", AccessKind::Admin)
            .await?;
        access.require(Role::Admin, "create backups")?;
        access
            .run(async {
                let ts = Utc::now().format("%Y%m%dT%H%M%SZ");
                let dest = self.data_dir.join("backups").join(format!("snap-{ts}.db"));
                let size_bytes = self.db.backup_to(&dest).await.map_err(internal)?;
                Ok(Json(BackupResult {
                    path: dest.display().to_string(),
                    size_bytes,
                }))
            })
            .await
    }
}

impl Cms {
    async fn access<'a>(
        &self,
        parts: &'a Parts,
        tool_name: &'static str,
        access_kind: AccessKind,
    ) -> Result<Access<'a>, ErrorData> {
        let caller = auth::caller(parts)?;
        let conn = self.db.connect().map_err(internal)?;
        let role = members::role(&conn, caller).await.map_err(internal)?;
        let mut call = ToolCall::new(SERVICE_NAME, tool_name, access_kind, caller, parts);
        if let Some(r) = role {
            call = call.with_actor_role(r.as_str());
        }
        Ok(Access { caller, role, call })
    }

    // One cache tag covers the whole site. A newer refresh supersedes any pending one.
    async fn queue_refresh(
        &self,
        conn: &Connection,
        topic: &str,
        actor: &str,
        data: Value,
    ) -> Result<String, ErrorData> {
        let event = events::emit(conn, &self.base_url, topic, Some(actor), data)
            .await
            .map_err(internal)?;
        conn.execute(
            "UPDATE settings SET pending_revalidation = ?1 WHERE id = 1",
            [event.id.as_str()],
        )
        .await
        .map_err(internal)?;
        Ok(event.id)
    }

    pub fn spawn_revalidation_worker(self) {
        tokio::spawn(async move {
            loop {
                tokio::time::sleep(std::time::Duration::from_secs(30)).await;
                match self.db.connect() {
                    Ok(conn) => {
                        self.notify_site(&conn, None).await;
                    }
                    Err(error) => tracing::warn!(%error, "could not open site refresh queue"),
                }
            }
        });
    }

    async fn notify_site(&self, conn: &Connection, event_id: Option<&str>) -> bool {
        self.deliver_refresh(conn, event_id)
            .await
            .unwrap_or_else(|error| {
                tracing::warn!(%error, "could not process site refresh");
                false
            })
    }

    async fn deliver_refresh(&self, conn: &Connection, event_id: Option<&str>) -> Result<bool> {
        let mut rows = conn
            .query(
                "SELECT o.id, o.source, o.topic, o.payload, s.revalidate_url, s.revalidate_secret \
                 FROM settings s JOIN outbox o ON o.id = s.pending_revalidation \
                 WHERE s.id = 1 AND (?1 IS NULL OR o.id = ?1)",
                [event_id],
            )
            .await?;
        let Some(row) = rows.next().await? else {
            return Ok(false);
        };
        drop(rows);
        let id: String = row.get(0)?;
        let url: Option<String> = row.get(4)?;
        let secret: Option<String> = row.get(5)?;
        let target = url
            .zip(secret)
            .filter(|(u, s)| !u.is_empty() && !s.is_empty())
            .or_else(|| {
                let url = std::env::var("HEADCODE_REVALIDATE_URL").ok()?;
                let secret = std::env::var("HEADCODE_REVALIDATE_SECRET").ok()?;
                (!url.is_empty() && !secret.is_empty()).then_some((url, secret))
            });
        let Some((url, secret)) = target else {
            return Ok(false);
        };
        let delivered = events::deliver_once(
            &self.http,
            &url,
            &secret,
            &id,
            &row.get::<String>(1)?,
            &row.get::<String>(2)?,
            &row.get::<String>(3)?,
        )
        .await;
        if delivered {
            // A delayed response must never acknowledge a newer write.
            conn.execute(
                "UPDATE settings SET pending_revalidation = NULL WHERE pending_revalidation = ?1",
                [id.as_str()],
            )
            .await?;
        }
        Ok(delivered)
    }
}

async fn recheck_admin(conn: &Connection, caller: &Caller) -> Result<(), ErrorData> {
    let role = members::role(conn, caller).await.map_err(internal)?;
    if role >= Some(Role::Admin) {
        return Ok(());
    }
    Err(refused(
        "Only admins can manage members. An admin can create a one-time invite with invite_create.",
    ))
}

fn check_member_update(status: MemberUpdate, sub: &str) -> Result<(), ErrorData> {
    match status {
        MemberUpdate::Updated => Ok(()),
        MemberUpdate::NotFound => Err(refused(format!("Member {sub} is not found."))),
        MemberUpdate::LastAdmin => Err(refused(
            "At least one admin is required; promote another member first.",
        )),
    }
}

async fn load_team(conn: &Connection) -> Result<Members, ErrorData> {
    let members = members::list_members(conn).await.map_err(internal)?;
    let invites = members::list_open_invites(conn).await.map_err(internal)?;
    Ok(Members { members, invites })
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
    db::transaction(&conn, anyhow::Error::from, || async {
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
        .await
    })
    .await?;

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

pub(crate) async fn fetch_entry(
    conn: &Connection,
    version: &str,
    slug: &str,
) -> Result<Option<Entry>> {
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

pub(crate) async fn fetch_entries_prefix(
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

    #[tokio::test]
    async fn site_refresh_retries_failed_delivery_and_skips_superseded_events() -> Result<()> {
        use axum::{Router, http::StatusCode, routing::post};
        use std::sync::atomic::{AtomicUsize, Ordering};

        let calls = Arc::new(AtomicUsize::new(0));
        let counter = calls.clone();
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await?;
        let url = format!("http://{}/", listener.local_addr()?);
        let app = Router::new().route(
            "/",
            post(move || async move {
                if counter.fetch_add(1, Ordering::SeqCst) == 0 {
                    StatusCode::SERVICE_UNAVAILABLE
                } else {
                    StatusCode::NO_CONTENT
                }
            }),
        );
        let server = tokio::spawn(async move { axum::serve(listener, app).await });
        let dir = std::env::temp_dir().join(format!("headcode-refresh-{}", Uuid::new_v4()));
        let db = Db::open(&dir.join("headcode.db").to_string_lossy()).await?;
        db.migrate(crate::MIGRATIONS).await?;
        let conn = db.connect()?;
        conn.execute(
            "UPDATE settings SET revalidate_url = ?1, revalidate_secret = 'test'",
            [url],
        )
        .await?;
        let cms = Cms {
            db,
            data_dir: dir.clone(),
            base_url: "local".into(),
            storage: LocalStorage::new(dir.join("media"))?,
            skills: None,
            http: reqwest::Client::new(),
        };
        let old = cms
            .queue_refresh(&conn, "headcode.published", "actor", json!({}))
            .await?;
        let latest = cms
            .queue_refresh(&conn, "headcode.live.updated", "actor", json!({}))
            .await?;
        assert!(!cms.deliver_refresh(&conn, Some(&old)).await?);
        assert!(!cms.deliver_refresh(&conn, Some(&latest)).await?);
        assert!(cms.deliver_refresh(&cms.db.connect()?, None).await?);
        assert!(!cms.deliver_refresh(&conn, None).await?);
        assert_eq!(calls.load(Ordering::SeqCst), 2);
        server.abort();
        std::fs::remove_dir_all(dir)?;
        Ok(())
    }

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
