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
/// Optional `role` comes from a signed claim issued by a trusted `mstack-hub`-backed auth server.
/// Optional `client_id` identifies the OAuth 2.1 client (`client_id` or `azp` claim), e.g. web app vs. Claude Desktop.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Caller {
    #[allow(dead_code)]
    pub iss: String,
    pub sub: String,
    #[allow(dead_code)]
    pub role: Option<String>,
    #[allow(dead_code)]
    pub client_id: Option<String>,
}

#[derive(Deserialize)]
struct UnverifiedIss {
    iss: String,
}

#[derive(Deserialize)]
struct Claims {
    sub: String,
    azp: Option<String>,
    client_id: Option<String>,
    role: Option<String>,
}

fn parse_issuer_entry(entry: &str) -> (String, String) {
    let (issuer_raw, jwks_override) = match entry.split_once('|') {
        Some((iss, jwks)) => (iss.trim(), Some(jwks.trim())),
        None => (entry.trim(), None),
    };
    let issuer = issuer_raw.trim_end_matches('/').to_string();
    let jwks_url = jwks_override
        .filter(|u| !u.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| format!("{issuer}/jwks"));
    (issuer, jwks_url)
}

fn resolve_client_id(client_id: Option<String>, azp: Option<String>) -> Option<String> {
    client_id
        .filter(|c| !c.is_empty())
        .or_else(|| azp.filter(|c| !c.is_empty()))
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
            .map(|entry| {
                let (issuer, jwks_url) = parse_issuer_entry(&entry);
                IssuerState {
                    issuer,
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
        let Some(client_id) = resolve_client_id(claims.client_id, claims.azp) else {
            bail!("missing client_id/azp claim");
        };
        Ok(Caller {
            iss: state.issuer.clone(),
            sub: claims.sub,
            role: claims.role.filter(|r| !r.is_empty()),
            client_id: Some(client_id),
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
            tracing::info!(
                target: "mstack::audit",
                event_type = "mcp.auth.denied",
                service = %auth.0.service_name,
                decision = "deny",
                status = "refused",
                reason = %error,
                "mcp audit"
            );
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_plain_and_custom_jwks_issuer_entries() {
        assert_eq!(
            parse_issuer_entry("https://auth.example.com/api/auth/"),
            (
                "https://auth.example.com/api/auth".to_string(),
                "https://auth.example.com/api/auth/jwks".to_string(),
            )
        );
        assert_eq!(
            parse_issuer_entry(" http://localhost:3081/api/auth | http://auth:3081/api/auth/jwks "),
            (
                "http://localhost:3081/api/auth".to_string(),
                "http://auth:3081/api/auth/jwks".to_string(),
            )
        );
    }

    #[test]
    fn resolves_client_id_from_client_id_or_azp() {
        assert_eq!(
            resolve_client_id(Some("rfc9068-client".into()), Some("oidc-azp".into())),
            Some("rfc9068-client".into())
        );
        assert_eq!(
            resolve_client_id(None, Some("claude-desktop".into())),
            Some("claude-desktop".into())
        );
        assert_eq!(
            resolve_client_id(Some(String::new()), Some("claude-code".into())),
            Some("claude-code".into())
        );
        assert_eq!(resolve_client_id(None, Some(String::new())), None);
        assert_eq!(resolve_client_id(None, None), None);
    }
}
