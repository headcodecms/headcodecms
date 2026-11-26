//! Multi-issuer OAuth 2.1 / OIDC JWT verifier (RFC 9068) with JWKS TTL cache.
//! `sub`-only: no email or PII enters the service.

use std::{
    sync::Arc,
    time::{Duration, Instant},
};

use anyhow::{Context, Result, bail};
use axum::{
    Json,
    extract::{Request, State},
    http::{HeaderValue, StatusCode, header},
    middleware::Next,
    response::{IntoResponse, Response},
};
use http::request::Parts;
use jsonwebtoken::{Algorithm, DecodingKey, Validation, decode, decode_header, jwk::JwkSet};
use rmcp::ErrorData;
use serde::Deserialize;
use serde_json::json;
use tokio::sync::RwLock;

const ALGORITHMS: [Algorithm; 3] = [Algorithm::EdDSA, Algorithm::ES256, Algorithm::RS256];
const JWKS_MIN_REFRESH: Duration = Duration::from_secs(30);
const JWKS_TTL: Duration = Duration::from_secs(900);

#[derive(Clone)]
pub struct Auth(Arc<Inner>);

struct Inner {
    service_name: String,
    base_url: String,
    issuers: Vec<IssuerState>,
    http: reqwest::Client,
}

struct IssuerState {
    issuer: String,
    jwks_url: String,
    keys: RwLock<(JwkSet, Option<Instant>)>,
}

/// Verified caller identity (`iss` + `sub` only, never email/PII).
#[derive(Clone, Debug)]
pub struct Caller {
    #[allow(dead_code)]
    pub iss: String,
    pub sub: String,
}

#[derive(Deserialize)]
struct UnverifiedIss {
    iss: String,
}

#[derive(Deserialize)]
struct Claims {
    sub: String,
    #[allow(dead_code)]
    azp: Option<String>,
}

impl Auth {
    pub fn new(
        service_name: impl Into<String>,
        base_url: &str,
        issuers: Vec<String>,
        http: reqwest::Client,
    ) -> Self {
        let issuers = issuers
            .into_iter()
            .map(|issuer| {
                let trimmed = issuer.trim_end_matches('/').to_string();
                let jwks_url = format!("{trimmed}/jwks");
                IssuerState {
                    issuer: trimmed,
                    jwks_url,
                    keys: RwLock::new((JwkSet { keys: vec![] }, None)),
                }
            })
            .collect();
        Self(Arc::new(Inner {
            service_name: service_name.into(),
            base_url: base_url.trim_end_matches('/').into(),
            issuers,
            http,
        }))
    }

    pub fn resource(&self) -> String {
        format!("{}/mcp", self.0.base_url)
    }

    fn metadata_url(&self) -> String {
        format!(
            "{}/.well-known/oauth-protected-resource/mcp",
            self.0.base_url
        )
    }

    pub async fn verify(&self, token: &str) -> Result<Caller> {
        let header = decode_header(token)?;
        if header.typ.as_deref() != Some("at+jwt") {
            bail!("not an access token (typ={:?})", header.typ);
        }
        if !ALGORITHMS.contains(&header.alg) {
            bail!("unsupported algorithm");
        }
        let kid = header.kid.context("missing kid")?;

        // Peek `iss` only to pick the configured issuer; signature + `iss` are verified below.
        let iss = jsonwebtoken::dangerous::insecure_decode::<UnverifiedIss>(token)?
            .claims
            .iss;
        let iss_trimmed = iss.trim_end_matches('/');

        let state = self
            .0
            .issuers
            .iter()
            .find(|i| i.issuer == iss_trimmed)
            .context("untrusted issuer")?;

        let key = self.key(state, &kid).await?;
        let mut validation = Validation::new(header.alg);
        validation.leeway = 30;
        validation.set_issuer(&[&state.issuer]);
        validation.set_audience(&[self.resource()]);
        validation.set_required_spec_claims(&["exp", "iss", "aud", "sub"]);

        let claims = decode::<Claims>(token, &key, &validation)?.claims;
        if claims.azp.is_none() {
            bail!("missing azp claim");
        }
        Ok(Caller {
            iss: state.issuer.clone(),
            sub: claims.sub,
        })
    }

    async fn key(&self, state: &IssuerState, kid: &str) -> Result<DecodingKey> {
        {
            let keys = state.keys.read().await;
            let fresh = keys.1.is_some_and(|at| at.elapsed() < JWKS_TTL);
            if fresh && let Some(jwk) = keys.0.find(kid) {
                return Ok(DecodingKey::from_jwk(jwk)?);
            }
            if keys.1.is_some_and(|at| at.elapsed() < JWKS_MIN_REFRESH)
                && keys.0.find(kid).is_none()
            {
                bail!("unknown kid");
            }
        }
        let fetched: JwkSet = self
            .0
            .http
            .get(&state.jwks_url)
            .send()
            .await?
            .error_for_status()?
            .json()
            .await?;
        let mut keys = state.keys.write().await;
        *keys = (fetched, Some(Instant::now()));
        let jwk = keys.0.find(kid).context("unknown kid")?;
        Ok(DecodingKey::from_jwk(jwk)?)
    }
}

/// Extracts the verified `Caller` injected by `auth::require`.
pub fn caller(parts: &Parts) -> Result<&Caller, ErrorData> {
    parts
        .extensions
        .get::<Caller>()
        .ok_or_else(|| ErrorData::internal_error("missing caller", None))
}

pub async fn require(State(auth): State<Auth>, mut request: Request, next: Next) -> Response {
    let token = request
        .headers()
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| {
            let (scheme, rest) = v.split_once(' ')?;
            scheme.eq_ignore_ascii_case("bearer").then_some(rest)
        });
    let Some(token) = token else {
        return challenge(&auth, None);
    };
    match auth.verify(token).await {
        Ok(caller) => {
            request.extensions_mut().insert(caller);
            next.run(request).await
        }
        Err(error) => {
            tracing::info!(%error, "rejected access token");
            challenge(&auth, Some("invalid_token"))
        }
    }
}

fn challenge(auth: &Auth, error: Option<&str>) -> Response {
    let mut value = format!("Bearer resource_metadata=\"{}\"", auth.metadata_url());
    if let Some(error) = error {
        value.push_str(&format!(", error=\"{error}\""));
    }
    let mut response = (
        StatusCode::UNAUTHORIZED,
        Json(json!({ "error": error.unwrap_or("unauthorized") })),
    )
        .into_response();
    if let Ok(hv) = HeaderValue::from_str(&value) {
        response.headers_mut().insert(header::WWW_AUTHENTICATE, hv);
    }
    response
}

pub async fn metadata(State(auth): State<Auth>) -> Response {
    let servers: Vec<&str> = auth.0.issuers.iter().map(|i| i.issuer.as_str()).collect();
    Json(json!({
        "resource": auth.resource(),
        "authorization_servers": servers,
        "bearer_methods_supported": ["header"],
        "scopes_supported": ["openid", "offline_access"],
        "resource_name": auth.0.service_name,
    }))
    .into_response()
}
