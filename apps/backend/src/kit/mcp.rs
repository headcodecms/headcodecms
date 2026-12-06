//! Axum + rmcp 3.11 server bootstrap.
//! Supports stateless HTTP (default) and stateful sessions (for MCP Elicitation & Tasks),
//! JSON tracing via `RUST_LOG`, HTTP timeouts, and `SIGTERM`/`SIGINT` graceful shutdown.

use std::{sync::Arc, time::Duration};

use anyhow::{Context, Result};
use axum::{Router, middleware, routing::get};
use rmcp::{
    ErrorData, ServerHandler,
    transport::streamable_http_server::{
        StreamableHttpServerConfig, StreamableHttpService,
        session::{local::LocalSessionManager, never::NeverSessionManager},
    },
};
use tracing_subscriber::EnvFilter;

use crate::kit::auth::{self, Auth};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum SessionMode {
    /// Default: zero server-side session memory, ideal for horizontal scaling and fast restarts.
    #[default]
    Stateless,
    /// Required when tools use server-to-client features such as MCP Elicitation or Tasks.
    #[allow(dead_code)]
    Stateful,
}

pub fn init_tracing(default_filter: &str) {
    let raw = std::env::var("RUST_LOG").unwrap_or_else(|_| default_filter.to_string());
    let spec = if raw.contains("mstack::audit") {
        raw
    } else {
        format!("{raw},mstack::audit=info")
    };
    let filter = EnvFilter::try_new(spec).unwrap_or_else(|_| EnvFilter::new(default_filter));
    tracing_subscriber::fmt()
        .with_env_filter(filter)
        .json()
        .flatten_event(true)
        .init();
}

pub fn http_client() -> Result<reqwest::Client> {
    Ok(reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(3))
        .timeout(Duration::from_secs(10))
        .build()?)
}

pub fn mcp_router<S, F>(base_url: &str, auth: Auth, mode: SessionMode, factory: F) -> Result<Router>
where
    S: ServerHandler + 'static,
    F: Fn() -> Result<S, std::io::Error> + Send + Sync + 'static,
{
    let authority = base_url
        .parse::<http::Uri>()?
        .authority()
        .context("MSTACK_URL needs a host")?
        .clone();
    let config = StreamableHttpServerConfig::default()
        .with_legacy_session_mode(false)
        .with_json_response(true)
        .with_allowed_hosts([authority.host(), authority.as_str()]);

    let protected = match mode {
        SessionMode::Stateless => {
            let service = StreamableHttpService::new(
                factory,
                Arc::new(NeverSessionManager::default()),
                config,
            );
            Router::new().route_service("/mcp", service)
        }
        SessionMode::Stateful => {
            let service = StreamableHttpService::new(
                factory,
                Arc::new(LocalSessionManager::default()),
                config,
            );
            Router::new().route_service("/mcp", service)
        }
    };

    Ok(protected
        .route_layer(middleware::from_fn_with_state(auth.clone(), auth::require))
        .route(
            "/.well-known/oauth-protected-resource/mcp",
            get(auth::metadata),
        )
        .with_state(auth))
}

pub async fn serve(host: &str, port: &str, app: Router) -> Result<()> {
    let listener = tokio::net::TcpListener::bind(format!("{host}:{port}")).await?;
    tracing::info!(%host, %port, "listening");
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;
    Ok(())
}

pub fn internal(error: impl std::fmt::Display) -> ErrorData {
    tracing::error!(%error, "internal error");
    ErrorData::internal_error("internal error", None)
}

#[allow(dead_code)]
pub fn refused(message: impl Into<String>) -> ErrorData {
    ErrorData::invalid_request(message.into(), None)
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            sig.recv().await;
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => tracing::info!("received SIGINT, shutting down"),
        _ = terminate => tracing::info!("received SIGTERM, shutting down"),
    }
}
