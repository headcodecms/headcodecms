use rmcp::schemars::{self, JsonSchema};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::cms::schema::{Schema, Section};
use crate::kit::members::{InviteInfo, Member, Role};

#[derive(Clone, Copy, Default, PartialEq, Eq, Deserialize, Serialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub enum Version {
    Draft,
    #[default]
    Live,
}

impl Version {
    pub fn as_str(self) -> &'static str {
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
    pub version: Version,
}

#[derive(Deserialize, JsonSchema)]
pub struct GetParams {
    /// A global's slug, e.g. "home", or a collection item as "<collection>/<name>", e.g. "blog/hello".
    pub slug: String,
    /// "live" (default) or "draft".
    #[serde(default)]
    pub version: Version,
}

#[derive(Deserialize, JsonSchema)]
pub struct UpdateParams {
    /// A global's slug, e.g. "home", or a collection item as "<collection>/<name>", e.g. "blog/hello".
    pub slug: String,
    /// "draft" or "live". A live write changes only live; ask the user whether to apply it to draft too.
    pub version: Version,
    /// The entry's sections in page order; replaces the existing ones. Each must match its JSON Schema from schema_get.
    pub sections: Vec<Section>,
}

#[derive(Deserialize, JsonSchema)]
pub struct DeleteParams {
    /// The entry's slug.
    pub slug: String,
    /// "draft" or "live". Deletes only this version.
    pub version: Version,
}

#[derive(Deserialize, JsonSchema)]
pub struct RollbackParams {
    /// A snapshot id from snapshots_list.
    pub snapshot: i64,
}

#[derive(Deserialize, JsonSchema)]
pub struct MediaAddParams {
    /// Where the file is served, e.g. https://<cms>/media/<file>.
    pub src: String,
    /// The storage key, to delete the file later.
    pub pathname: String,
    pub content_type: String,
    pub size: i64,
    pub width: Option<i32>,
    pub height: Option<i32>,
    pub blur_data_url: Option<String>,
    #[serde(default)]
    pub alt: String,
}

#[derive(Deserialize, JsonSchema)]
pub struct MediaDeleteParams {
    /// A media id from media_list.
    pub id: String,
}

#[derive(Deserialize, JsonSchema)]
pub struct PushParams {
    /// The schema, as written by the site's `pnpm schema`.
    pub schema: Schema,
}

#[derive(Deserialize, JsonSchema)]
pub struct InviteCreateParams {
    /// "editor" (draft, publish, media) or "admin" (also manages schema and members).
    pub role: Role,
    /// Optional non-PII display label (e.g. "Editor 1" or "Agency").
    #[serde(default)]
    pub label: String,
    /// Lifetime in hours (1..720, default 72).
    #[serde(default = "default_invite_ttl")]
    pub ttl_hours: i64,
}

fn default_invite_ttl() -> i64 {
    72
}

#[derive(Deserialize, JsonSchema)]
pub struct InviteRedeemParams {
    /// The one-time invite token from an admin.
    pub token: String,
}

#[derive(Deserialize, JsonSchema)]
pub struct InviteRevokeParams {
    /// An open invite id from members_list.
    pub id: String,
}

#[derive(Deserialize, JsonSchema)]
pub struct MemberRoleParams {
    /// The member's OAuth issuer (`iss`) from members_list.
    pub iss: String,
    /// The member's OAuth subject (`sub`) from members_list.
    pub sub: String,
    /// New role: "editor" or "admin".
    pub role: Role,
}

#[derive(Deserialize, JsonSchema)]
pub struct MemberRevokeParams {
    /// The member's OAuth issuer (`iss`) from members_list.
    pub iss: String,
    /// The member's OAuth subject (`sub`) from members_list.
    pub sub: String,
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
    pub slug: String,
    pub updated_at: String,
    pub updated_by: String,
}

#[derive(Serialize, JsonSchema)]
pub struct Entries {
    pub entries: Vec<Listed>,
}

#[derive(Serialize, JsonSchema)]
pub struct Pushed {
    pub sections: usize,
    pub globals: usize,
    pub collections: usize,
    /// Entries that do not match the new schema; each must be fixed on its next save.
    pub invalid: Vec<Invalid>,
}

#[derive(Serialize, JsonSchema)]
pub struct Published {
    pub entries: usize,
    pub snapshot: i64,
    pub event_id: String,
    pub site_refreshed: bool,
}

#[derive(Serialize, JsonSchema)]
pub struct RolledBack {
    pub entries: usize,
    pub snapshot: i64,
    pub event_id: String,
    pub site_refreshed: bool,
}

#[derive(Serialize, JsonSchema)]
pub struct Snapshot {
    pub id: i64,
    pub reason: String,
    pub created_at: String,
    pub created_by: String,
    pub entries: i64,
}

#[derive(Serialize, JsonSchema)]
pub struct Snapshots {
    pub snapshots: Vec<Snapshot>,
}

#[derive(Serialize, JsonSchema)]
pub struct Media {
    pub id: String,
    pub src: String,
    pub pathname: String,
    pub content_type: String,
    pub size: i64,
    pub width: Option<i64>,
    pub height: Option<i64>,
    #[serde(rename = "blurDataURL")]
    pub blur_data_url: Option<String>,
    pub alt: String,
    pub created_at: String,
}

#[derive(Serialize, JsonSchema)]
pub struct MediaList {
    pub media: Vec<Media>,
}

#[derive(Serialize, JsonSchema)]
pub struct MediaDeleted {
    pub pathname: String,
}

#[derive(Serialize, JsonSchema)]
pub struct Change {
    pub slug: String,
    pub status: String,
    pub draft_updated_at: Option<String>,
    pub live_updated_at: Option<String>,
}

#[derive(Serialize, JsonSchema)]
pub struct Changes {
    pub changes: Vec<Change>,
}

#[derive(Serialize, JsonSchema)]
pub struct Preview {
    pub token: String,
}

#[derive(Serialize, JsonSchema)]
pub struct Reset {
    pub entries: usize,
}

#[derive(Serialize, JsonSchema)]
pub struct Invalid {
    pub slug: String,
    pub version: String,
    pub problems: Vec<String>,
}

#[derive(Serialize, JsonSchema)]
pub struct Members {
    pub members: Vec<Member>,
    pub invites: Vec<InviteInfo>,
}

#[derive(Serialize, JsonSchema)]
pub struct InviteCreated {
    pub invite: InviteInfo,
    /// One-time token. Shown once — share via /admin?invite=<token> or pass to invite_redeem.
    pub token: String,
}

#[derive(Serialize, JsonSchema)]
pub struct InviteRedeemed {
    pub member: Member,
}

#[derive(Serialize, JsonSchema)]
pub struct BackupResult {
    pub path: String,
    pub size_bytes: u64,
}
