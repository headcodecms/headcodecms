pub mod cms;
pub mod kit;

use anyhow::Result;
use axum::{
    Router,
    extract::DefaultBodyLimit,
    middleware,
    routing::{get, post},
};
use serde_json::json;

use crate::{
    cms::Cms,
    kit::{
        auth::{self, Auth},
        events,
        mcp::{self, SessionMode},
        members,
    },
};

pub const MIGRATIONS: &[&str] = &[
    events::MIGRATION_SQL,
    members::MIGRATION_SQL,
    cms::MIGRATION_SQL,
    "ALTER TABLE settings ADD COLUMN pending_revalidation TEXT;",
];

const MAX_UPLOAD_BYTES: usize = 20 * 1024 * 1024;

/// Single-tenant HTTP + MCP router:
/// `/mcp`, `/live`, `/live/{*slug}`, `/draft`, `/draft/{*slug}`, `/media`, `/media/{file}`,
/// `/health`, and `/.well-known/oauth-protected-resource/mcp`.
pub fn router(cms: Cms, auth: Auth, mode: SessionMode) -> Result<Router> {
    let base_url = cms.base_url.clone();
    let mcp_cms = cms.clone();
    let mcp_routes = mcp::mcp_router(&base_url, auth.clone(), mode, move || Ok(mcp_cms.clone()))?;

    let media_upload = Router::new()
        .route("/media", post(cms::http::media_upload))
        .layer(DefaultBodyLimit::max(MAX_UPLOAD_BYTES))
        .route_layer(middleware::from_fn_with_state(auth, auth::require))
        .with_state(cms.clone());

    let content = Router::new()
        .route("/live", get(cms::http::live_list))
        .route("/live/{*slug}", get(cms::http::live_get))
        .route("/draft", get(cms::http::draft_list))
        .route("/draft/{*slug}", get(cms::http::draft_get))
        .route("/media/{file}", get(cms::http::media_get))
        .with_state(cms);

    let hostname = std::fs::read_to_string("/etc/hostname")
        .map(|s| s.trim().to_string())
        .unwrap_or_else(|_| "local".into());

    Ok(Router::new()
        .route(
            "/health",
            get(move || {
                let hostname = hostname.clone();
                async move { axum::Json(json!({ "ok": true, "host": hostname })) }
            }),
        )
        .merge(content)
        .merge(media_upload)
        .merge(mcp_routes))
}

pub fn env(name: &str, default: &str) -> String {
    std::env::var(name).unwrap_or_else(|_| default.into())
}
