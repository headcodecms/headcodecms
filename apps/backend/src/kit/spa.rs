//! Static Vite SPA hosting and same-origin OAuth 2.1 PKCE cookie session routes.
//! Serves built frontend assets directly from the single-tenant Rust container (~6 MiB RAM,
//! zero Node runtime, zero CORS issues, refresh tokens kept strictly HttpOnly).

use std::{
    path::{Component, Path, PathBuf},
    sync::Arc,
    time::{SystemTime, UNIX_EPOCH},
};

use axum::{
    Json, Router,
    body::Body,
    extract::{Query, State},
    http::{HeaderMap, HeaderValue, Method, StatusCode, Uri, header},
    response::{IntoResponse, Redirect, Response},
    routing::{get, post},
};
use serde::{Deserialize, Serialize};
use serde_json::json;
use sha2::{Digest, Sha256};
use tokio::sync::RwLock;
use uuid::Uuid;

const COOKIE_OAUTH: &str = "mstack_oauth";
const COOKIE_ACCESS: &str = "mstack_at";
const COOKIE_REFRESH: &str = "mstack_rt";
const SCOPE: &str = "openid offline_access";

/// Returns a router serving a built static SPA directory (e.g. Vite `dist/`).
/// Mount via `.merge(spa::router(dir))` or `.fallback_service(...)` AFTER API and `/mcp` routes.
pub fn router(dir: impl Into<PathBuf>) -> Router {
    let root = Arc::new(dir.into());
    Router::new().fallback(move |method: Method, uri: Uri| {
        let root = Arc::clone(&root);
        async move { serve_spa(&root, method, uri).await }
    })
}

/// Returns `Some(Router)` if `dir/index.html` exists on disk, or `None` otherwise.
pub fn router_if_present(dir: impl AsRef<Path>) -> Option<Router> {
    let dir = dir.as_ref();
    dir.join("index.html").is_file().then(|| router(dir))
}

/// Serves `GET /theme.css` from an optional mounted CSS file (e.g. `MSTACK_THEME_CSS`).
/// Returns an empty `200 OK` stylesheet when unset so SPAs can load `/theme.css` unconditionally
/// and override `shadcn/ui` CSS variables at runtime without forking the image.
pub fn theme_router(path: Option<PathBuf>) -> Router {
    let path = Arc::new(path);
    Router::new().route(
        "/theme.css",
        get(move |method: Method| {
            let path = Arc::clone(&path);
            async move { serve_theme(path.as_deref(), method == Method::HEAD).await }
        }),
    )
}

async fn serve_theme(path: Option<&Path>, head_only: bool) -> Response {
    if let Some(p) = path
        && p.is_file()
    {
        return serve_file(p, head_only, false).await;
    }
    let default_css = b"/* default theme */\n";
    let body = if head_only {
        Body::empty()
    } else {
        Body::from(&default_css[..])
    };
    let mut response = Response::new(body);
    *response.status_mut() = StatusCode::OK;
    let headers = response.headers_mut();
    headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("text/css; charset=utf-8"),
    );
    if let Ok(hv) = HeaderValue::from_str(&default_css.len().to_string()) {
        headers.insert(header::CONTENT_LENGTH, hv);
    }
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache"));
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    response
}

async fn serve_spa(root: &Path, method: Method, uri: Uri) -> Response {
    if method != Method::GET && method != Method::HEAD {
        return StatusCode::NOT_FOUND.into_response();
    }
    let raw_path = uri.path();
    if is_reserved_prefix(raw_path) {
        return StatusCode::NOT_FOUND.into_response();
    }

    let Some(rel) = safe_relative_path(raw_path) else {
        return StatusCode::NOT_FOUND.into_response();
    };

    let candidate = if rel.as_os_str().is_empty() {
        root.join("index.html")
    } else {
        root.join(&rel)
    };

    if candidate.is_file() {
        let immutable = rel.starts_with("assets");
        return serve_file(&candidate, method == Method::HEAD, immutable).await;
    }

    // Missing file with extension (e.g. /assets/stale.js, /favicon.ico) -> 404, never index.html.
    if rel.extension().is_some() {
        return StatusCode::NOT_FOUND.into_response();
    }

    // Extensionless client-side route -> SPA fallback to index.html.
    let index = root.join("index.html");
    if index.is_file() {
        serve_file(&index, method == Method::HEAD, false).await
    } else {
        StatusCode::NOT_FOUND.into_response()
    }
}

fn is_reserved_prefix(path: &str) -> bool {
    matches!(path, "/mcp" | "/health")
        || path.starts_with("/mcp/")
        || path.starts_with("/api/")
        || path.starts_with("/auth/")
        || path.starts_with("/internal/")
        || path.starts_with("/.well-known/")
}

fn safe_relative_path(raw: &str) -> Option<PathBuf> {
    if raw.contains('\0') || raw.contains('\\') {
        return None;
    }
    let trimmed = raw.trim_start_matches('/');
    let mut clean = PathBuf::new();
    for component in Path::new(trimmed).components() {
        match component {
            Component::Normal(seg) => clean.push(seg),
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => return None,
        }
    }
    Some(clean)
}

async fn serve_file(path: &Path, head_only: bool, immutable: bool) -> Response {
    let owned = path.to_path_buf();
    let Ok(Ok(bytes)) = tokio::task::spawn_blocking(move || std::fs::read(&owned)).await else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let len = bytes.len();
    let body = if head_only {
        Body::empty()
    } else {
        Body::from(bytes)
    };

    let cache = if immutable {
        "public, max-age=31536000, immutable"
    } else {
        "no-cache"
    };

    let mut response = Response::new(body);
    *response.status_mut() = StatusCode::OK;
    let headers = response.headers_mut();
    headers.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static(content_type_for(path)),
    );
    if let Ok(hv) = HeaderValue::from_str(&len.to_string()) {
        headers.insert(header::CONTENT_LENGTH, hv);
    }
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static(cache));
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    headers.insert(header::X_FRAME_OPTIONS, HeaderValue::from_static("DENY"));
    headers.insert(
        header::REFERRER_POLICY,
        HeaderValue::from_static("strict-origin-when-cross-origin"),
    );
    response
}

fn content_type_for(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(str::to_ascii_lowercase)
        .as_deref()
    {
        Some("html") => "text/html; charset=utf-8",
        Some("js" | "mjs") => "application/javascript; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("json" | "webmanifest") => "application/json; charset=utf-8",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        Some("jpg" | "jpeg") => "image/jpeg",
        Some("webp") => "image/webp",
        Some("ico") => "image/x-icon",
        Some("woff2") => "font/woff2",
        Some("woff") => "font/woff",
        Some("txt") => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

// ---------------------------------------------------------------------------
// Same-origin OAuth 2.1 PKCE session routes for SPAs (/auth/*)
// ---------------------------------------------------------------------------

#[derive(Clone)]
pub struct SpaAuthConfig {
    pub service_name: String,
    pub base_url: String,
    /// Browser-facing OAuth issuer URL (e.g. `https://auth.example.com/api/auth`).
    pub issuer: String,
    /// Server-to-server issuer base URL for `/oauth2/token` & DCR (defaults to `issuer`).
    pub token_issuer: String,
    /// Optional pre-registered OAuth 2.1 public `client_id`. If `None`, DCR is used automatically.
    pub client_id: Option<String>,
    pub http: reqwest::Client,
}

impl SpaAuthConfig {
    /// Parses an `AUTH_ISSUERS` entry (supporting `external_issuer|internal_jwks_url`).
    pub fn from_issuer_entry(
        service_name: impl Into<String>,
        base_url: impl Into<String>,
        issuer_entry: &str,
        client_id: Option<String>,
        http: reqwest::Client,
    ) -> Self {
        let (issuer, token_issuer) = split_issuer_urls(issuer_entry);
        Self {
            service_name: service_name.into(),
            base_url: base_url.into().trim_end_matches('/').to_string(),
            issuer,
            token_issuer,
            client_id: client_id.filter(|c| !c.trim().is_empty()),
            http,
        }
    }
}

fn split_issuer_urls(entry: &str) -> (String, String) {
    match entry.split_once('|') {
        Some((ext, jwks)) => {
            let ext_trimmed = ext.trim().trim_end_matches('/').to_string();
            let internal_base = jwks
                .trim()
                .trim_end_matches('/')
                .strip_suffix("/jwks")
                .unwrap_or(jwks.trim().trim_end_matches('/'))
                .to_string();
            let token_issuer = if internal_base.is_empty() {
                ext_trimmed.clone()
            } else {
                internal_base
            };
            (ext_trimmed, token_issuer)
        }
        None => {
            let trimmed = entry.trim().trim_end_matches('/').to_string();
            (trimmed.clone(), trimmed)
        }
    }
}

#[derive(Clone)]
struct SpaAuthState(Arc<SpaAuthInner>);

struct SpaAuthInner {
    service_name: String,
    base_url: String,
    issuer: String,
    token_issuer: String,
    secure_cookies: bool,
    client_id: RwLock<Option<String>>,
    http: reqwest::Client,
}

impl SpaAuthState {
    fn mcp_url(&self) -> String {
        format!("{}/mcp", self.0.base_url)
    }

    fn redirect_uri(&self) -> String {
        format!("{}/auth/callback", self.0.base_url)
    }

    async fn resolve_client_id(&self) -> anyhow::Result<String> {
        if let Some(id) = self.0.client_id.read().await.clone() {
            return Ok(id);
        }
        let mut guard = self.0.client_id.write().await;
        if let Some(id) = guard.clone() {
            return Ok(id);
        }

        // Auto-register public PKCE client via Dynamic Client Registration (RFC 7591).
        let register_url = format!("{}/oauth2/register", self.0.token_issuer);
        let resp: DcrResponse = self
            .0
            .http
            .post(&register_url)
            .json(&json!({
                "client_name": format!("{} Web", self.0.service_name),
                "redirect_uris": [self.redirect_uri()],
                "token_endpoint_auth_method": "none",
                "grant_types": ["authorization_code", "refresh_token"],
                "response_types": ["code"],
            }))
            .send()
            .await?
            .error_for_status()?
            .json()
            .await?;
        *guard = Some(resp.client_id.clone());
        Ok(resp.client_id)
    }

    async fn exchange_tokens(&self, form: &[(&str, &str)]) -> Option<TokenResponse> {
        let token_url = format!("{}/oauth2/token", self.0.token_issuer);
        let body = form
            .iter()
            .map(|(k, v)| format!("{}={}", url_encode(k), url_encode(v)))
            .collect::<Vec<_>>()
            .join("&");
        let res = self
            .0
            .http
            .post(&token_url)
            .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded")
            .body(body)
            .send()
            .await
            .ok()?;
        if !res.status().is_success() {
            return None;
        }
        res.json::<TokenResponse>().await.ok()
    }
}

#[derive(Deserialize)]
struct DcrResponse {
    client_id: String,
}

#[derive(Deserialize)]
struct LoginQuery {
    #[serde(rename = "returnTo")]
    return_to: Option<String>,
}

#[derive(Deserialize)]
struct CallbackQuery {
    code: Option<String>,
    state: Option<String>,
}

#[derive(Serialize, Deserialize)]
struct PendingOAuth {
    v: String,
    s: String,
    r: String,
}

#[derive(Deserialize)]
struct TokenResponse {
    access_token: String,
    refresh_token: Option<String>,
    expires_in: Option<u64>,
}

#[derive(Deserialize)]
struct JwtExp {
    exp: u64,
}

/// Mounts `/auth/login`, `/auth/callback`, `/auth/token`, `/auth/logout`, and `/auth/config`.
pub fn auth_router(cfg: SpaAuthConfig) -> Router {
    let secure_cookies = cfg.base_url.starts_with("https://");
    let state = SpaAuthState(Arc::new(SpaAuthInner {
        service_name: cfg.service_name,
        base_url: cfg.base_url,
        issuer: cfg.issuer,
        token_issuer: cfg.token_issuer,
        secure_cookies,
        client_id: RwLock::new(cfg.client_id),
        http: cfg.http,
    }));

    Router::new()
        .route("/auth/login", get(auth_login))
        .route("/auth/callback", get(auth_callback))
        .route("/auth/token", get(auth_token))
        .route("/auth/logout", post(auth_logout).get(auth_logout_redirect))
        .route("/auth/config", get(auth_config))
        .with_state(state)
}

async fn auth_config(State(state): State<SpaAuthState>) -> Response {
    (
        [(header::CACHE_CONTROL, "no-store")],
        Json(json!({
            "service": state.0.service_name,
            "mcp_url": state.mcp_url(),
            "issuer": state.0.issuer,
        })),
    )
        .into_response()
}

async fn auth_login(
    State(state): State<SpaAuthState>,
    Query(query): Query<LoginQuery>,
) -> Response {
    let Ok(client_id) = state.resolve_client_id().await else {
        return (
            StatusCode::BAD_GATEWAY,
            "OAuth client registration failed. Check AUTH_ISSUERS or MSTACK_WEB_CLIENT_ID.",
        )
            .into_response();
    };

    let verifier = random_token();
    let oauth_state = random_token();
    let challenge = pkce_s256(&verifier);
    let return_to = sanitize_return_to(query.return_to.as_deref());
    let redirect_uri = state.redirect_uri();
    let resource = state.mcp_url();

    let authorize_url = format!(
        "{}/oauth2/authorize?response_type=code&client_id={}&redirect_uri={}&scope={}&state={}&code_challenge={}&code_challenge_method=S256&resource={}",
        state.0.issuer,
        url_encode(&client_id),
        url_encode(&redirect_uri),
        url_encode(SCOPE),
        url_encode(&oauth_state),
        url_encode(&challenge),
        url_encode(&resource),
    );

    let pending = PendingOAuth {
        v: verifier,
        s: oauth_state,
        r: return_to,
    };
    let encoded_cookie = serde_json::to_vec(&pending)
        .map(|b| base64url_encode(&b))
        .unwrap_or_default();

    let mut response = Redirect::temporary(&authorize_url).into_response();
    append_cookie(
        &mut response,
        COOKIE_OAUTH,
        &encoded_cookie,
        600,
        state.0.secure_cookies,
    );
    response
}

async fn auth_callback(
    State(state): State<SpaAuthState>,
    headers: HeaderMap,
    Query(query): Query<CallbackQuery>,
) -> Response {
    let Some(raw_cookie) = get_cookie(&headers, COOKIE_OAUTH) else {
        return (StatusCode::BAD_REQUEST, "Missing OAuth session cookie.").into_response();
    };
    let Some(decoded) = base64url_decode(&raw_cookie) else {
        return (StatusCode::BAD_REQUEST, "Malformed OAuth session cookie.").into_response();
    };
    let Ok(pending) = serde_json::from_slice::<PendingOAuth>(&decoded) else {
        return (StatusCode::BAD_REQUEST, "Invalid OAuth session cookie.").into_response();
    };

    let Some(code) = query.code.filter(|c| !c.is_empty()) else {
        return (StatusCode::BAD_REQUEST, "Missing authorization code.").into_response();
    };
    if query.state.as_deref() != Some(pending.s.as_str()) {
        return (StatusCode::BAD_REQUEST, "OAuth state mismatch.").into_response();
    }

    let Ok(client_id) = state.resolve_client_id().await else {
        return (StatusCode::BAD_GATEWAY, "OAuth client unavailable.").into_response();
    };
    let redirect_uri = state.redirect_uri();
    let resource = state.mcp_url();

    let Some(tokens) = state
        .exchange_tokens(&[
            ("grant_type", "authorization_code"),
            ("code", &code),
            ("redirect_uri", &redirect_uri),
            ("client_id", &client_id),
            ("code_verifier", &pending.v),
            ("resource", &resource),
        ])
        .await
    else {
        return (StatusCode::BAD_REQUEST, "Sign-in failed. Please try again.").into_response();
    };

    let target = format!(
        "{}{}",
        state.0.base_url,
        sanitize_return_to(Some(&pending.r))
    );
    let mut response = Redirect::temporary(&target).into_response();
    clear_cookie(&mut response, COOKIE_OAUTH, state.0.secure_cookies);
    set_token_cookies(&mut response, &tokens, state.0.secure_cookies);
    response
}

async fn auth_token(State(state): State<SpaAuthState>, headers: HeaderMap) -> Response {
    let existing_access = get_cookie(&headers, COOKIE_ACCESS);
    let existing_refresh = get_cookie(&headers, COOKIE_REFRESH);

    if let Some(ref token) = existing_access {
        let remaining = jwt_remaining_secs(token);
        if remaining >= 60 {
            return (
                [(header::CACHE_CONTROL, "no-store")],
                Json(json!({ "access_token": token, "expires_in": remaining })),
            )
                .into_response();
        }
    }

    if let Some(refresh) = existing_refresh
        && let Ok(client_id) = state.resolve_client_id().await
    {
        let resource = state.mcp_url();
        if let Some(tokens) = state
            .exchange_tokens(&[
                ("grant_type", "refresh_token"),
                ("refresh_token", &refresh),
                ("client_id", &client_id),
                ("resource", &resource),
            ])
            .await
        {
            let expires_in = tokens
                .expires_in
                .unwrap_or_else(|| jwt_remaining_secs(&tokens.access_token));
            let mut response = (
                [(header::CACHE_CONTROL, "no-store")],
                Json(json!({ "access_token": tokens.access_token, "expires_in": expires_in })),
            )
                .into_response();
            set_token_cookies(&mut response, &tokens, state.0.secure_cookies);
            return response;
        }
    }

    (
        StatusCode::UNAUTHORIZED,
        [(header::CACHE_CONTROL, "no-store")],
        Json(json!({ "error": "not_signed_in" })),
    )
        .into_response()
}

fn auth_logout_url(issuer: &str, base_url: &str) -> String {
    let trimmed = issuer.trim_end_matches('/');
    let auth_origin = trimmed.strip_suffix("/api/auth").unwrap_or(trimmed);
    format!("{auth_origin}/logout?redirect={}", url_encode(base_url))
}

async fn auth_logout(State(state): State<SpaAuthState>) -> Response {
    let logout_url = auth_logout_url(&state.0.issuer, &state.0.base_url);
    let mut response = (
        [(header::CACHE_CONTROL, "no-store")],
        Json(json!({ "ok": true, "logout_url": logout_url })),
    )
        .into_response();
    clear_cookie(&mut response, COOKIE_OAUTH, state.0.secure_cookies);
    clear_cookie(&mut response, COOKIE_ACCESS, state.0.secure_cookies);
    clear_cookie(&mut response, COOKIE_REFRESH, state.0.secure_cookies);
    response
}

async fn auth_logout_redirect(State(state): State<SpaAuthState>) -> Response {
    let logout_url = auth_logout_url(&state.0.issuer, &state.0.base_url);
    let mut response = Redirect::to(&logout_url).into_response();
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    clear_cookie(&mut response, COOKIE_OAUTH, state.0.secure_cookies);
    clear_cookie(&mut response, COOKIE_ACCESS, state.0.secure_cookies);
    clear_cookie(&mut response, COOKIE_REFRESH, state.0.secure_cookies);
    response
}

fn sanitize_return_to(raw: Option<&str>) -> String {
    match raw {
        Some(p)
            if p.starts_with('/')
                && !p.starts_with("//")
                && !p.contains('\r')
                && !p.contains('\n') =>
        {
            p.to_string()
        }
        _ => "/".to_string(),
    }
}

fn random_token() -> String {
    format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple())
}

fn pkce_s256(verifier: &str) -> String {
    let digest = Sha256::digest(verifier.as_bytes());
    base64url_encode(&digest)
}

fn set_token_cookies(response: &mut Response, tokens: &TokenResponse, secure: bool) {
    let access_ttl = tokens.expires_in.unwrap_or(3600);
    append_cookie(
        response,
        COOKIE_ACCESS,
        &tokens.access_token,
        access_ttl,
        secure,
    );
    if let Some(ref refresh) = tokens.refresh_token {
        append_cookie(response, COOKIE_REFRESH, refresh, 30 * 24 * 3600, secure);
    }
}

fn append_cookie(response: &mut Response, name: &str, value: &str, max_age: u64, secure: bool) {
    let sec = if secure { "; Secure" } else { "" };
    let header_val =
        format!("{name}={value}; HttpOnly; SameSite=Lax; Path=/; Max-Age={max_age}{sec}");
    if let Ok(hv) = HeaderValue::from_str(&header_val) {
        response.headers_mut().append(header::SET_COOKIE, hv);
    }
}

fn clear_cookie(response: &mut Response, name: &str, secure: bool) {
    append_cookie(response, name, "", 0, secure);
}

fn get_cookie(headers: &HeaderMap, name: &str) -> Option<String> {
    for raw in headers.get_all(header::COOKIE) {
        let Ok(s) = raw.to_str() else {
            continue;
        };
        for pair in s.split(';') {
            let Some((k, v)) = pair.trim().split_once('=') else {
                continue;
            };
            if k.trim() == name && !v.is_empty() {
                return Some(v.trim().to_string());
            }
        }
    }
    None
}

fn jwt_remaining_secs(token: &str) -> u64 {
    let mut parts = token.split('.');
    let _header = parts.next();
    let Some(payload) = parts.next() else {
        return 0;
    };
    let Some(bytes) = base64url_decode(payload) else {
        return 0;
    };
    let Ok(claims) = serde_json::from_slice::<JwtExp>(&bytes) else {
        return 0;
    };
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    claims.exp.saturating_sub(now)
}

fn url_encode(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for byte in input.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char);
            }
            _ => {
                let hex = b"0123456789ABCDEF";
                out.push('%');
                out.push(hex[(byte >> 4) as usize] as char);
                out.push(hex[(byte & 0x0f) as usize] as char);
            }
        }
    }
    out
}

fn base64url_encode(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = String::with_capacity((bytes.len() * 4).div_ceil(3));
    for chunk in bytes.chunks(3) {
        let b0 = u32::from(chunk[0]);
        let b1 = chunk.get(1).copied().map(u32::from).unwrap_or(0);
        let b2 = chunk.get(2).copied().map(u32::from).unwrap_or(0);
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((n >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((n >> 12) & 0x3f) as usize] as char);
        if chunk.len() > 1 {
            out.push(TABLE[((n >> 6) & 0x3f) as usize] as char);
        }
        if chunk.len() > 2 {
            out.push(TABLE[(n & 0x3f) as usize] as char);
        }
    }
    out
}

fn base64url_decode(input: &str) -> Option<Vec<u8>> {
    let bytes = input.trim_end_matches('=').as_bytes();
    let mut out = Vec::with_capacity((bytes.len() * 3) / 4);
    let mut buf: u32 = 0;
    let mut bits: u8 = 0;
    for &b in bytes {
        let val: u32 = match b {
            b'A'..=b'Z' => u32::from(b - b'A'),
            b'a'..=b'z' => u32::from(b - b'a' + 26),
            b'0'..=b'9' => u32::from(b - b'0' + 52),
            b'-' => 62,
            b'_' => 63,
            _ => return None,
        };
        buf = (buf << 6) | val;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xff) as u8);
        }
    }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_path_traversal_and_normalizes_clean_paths() {
        assert_eq!(safe_relative_path("/"), Some(PathBuf::new()));
        assert_eq!(
            safe_relative_path("/assets/app-123.js"),
            Some(PathBuf::from("assets/app-123.js"))
        );
        assert_eq!(safe_relative_path("/../etc/passwd"), None);
        assert_eq!(safe_relative_path("/assets/../../secret"), None);
        assert_eq!(safe_relative_path("/foo\\bar"), None);
    }

    #[test]
    fn splits_external_and_internal_issuer_urls() {
        assert_eq!(
            split_issuer_urls("https://auth.example.com/api/auth/"),
            (
                "https://auth.example.com/api/auth".into(),
                "https://auth.example.com/api/auth".into()
            )
        );
        assert_eq!(
            split_issuer_urls("http://localhost:3081/api/auth|http://auth:3081/api/auth/jwks"),
            (
                "http://localhost:3081/api/auth".into(),
                "http://auth:3081/api/auth".into()
            )
        );
    }

    #[test]
    fn base64url_and_pkce_s256_roundtrip() {
        let data = b"hello mstack spa oauth!";
        let enc = base64url_encode(data);
        assert!(!enc.contains('='));
        assert_eq!(base64url_decode(&enc).as_deref(), Some(data.as_slice()));

        // RFC 7636 Appendix B test vector:
        let verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
        assert_eq!(
            pkce_s256(verifier),
            "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
        );
    }

    #[test]
    fn sanitizes_return_to_against_open_redirects() {
        assert_eq!(sanitize_return_to(Some("/apps/headcode")), "/apps/headcode");
        assert_eq!(sanitize_return_to(Some("//evil.com")), "/");
        assert_eq!(sanitize_return_to(Some("https://evil.com")), "/");
        assert_eq!(sanitize_return_to(None), "/");
    }

    #[test]
    fn builds_auth_logout_url() {
        assert_eq!(
            auth_logout_url(
                "https://auth.example.com/api/auth",
                "https://hub.example.com"
            ),
            "https://auth.example.com/logout?redirect=https%3A%2F%2Fhub.example.com"
        );
        assert_eq!(
            auth_logout_url("http://localhost:3081/api/auth/", "http://localhost:3080"),
            "http://localhost:3081/logout?redirect=http%3A%2F%2Flocalhost%3A3080"
        );
    }

    #[tokio::test]
    async fn serves_spa_assets_fallback_and_404_for_missing_files() {
        let dir = std::env::temp_dir().join(format!("mstack-spa-{}", Uuid::new_v4()));
        std::fs::create_dir_all(dir.join("assets")).unwrap();
        std::fs::write(dir.join("index.html"), "<!doctype html><html>hi</html>").unwrap();
        std::fs::write(dir.join("assets/app-abc.js"), "console.log(1)").unwrap();

        let root_res = serve_spa(&dir, Method::GET, "/".parse().unwrap()).await;
        assert_eq!(root_res.status(), StatusCode::OK);
        assert_eq!(
            root_res.headers().get(header::CACHE_CONTROL).unwrap(),
            "no-cache"
        );

        let asset_res = serve_spa(&dir, Method::GET, "/assets/app-abc.js".parse().unwrap()).await;
        assert_eq!(asset_res.status(), StatusCode::OK);
        assert!(
            asset_res
                .headers()
                .get(header::CACHE_CONTROL)
                .unwrap()
                .to_str()
                .unwrap()
                .contains("immutable")
        );

        let fallback_res = serve_spa(&dir, Method::GET, "/apps/headcode".parse().unwrap()).await;
        assert_eq!(fallback_res.status(), StatusCode::OK);

        let missing_asset =
            serve_spa(&dir, Method::GET, "/assets/missing.js".parse().unwrap()).await;
        assert_eq!(missing_asset.status(), StatusCode::NOT_FOUND);

        let reserved = serve_spa(&dir, Method::GET, "/api/unknown".parse().unwrap()).await;
        assert_eq!(reserved.status(), StatusCode::NOT_FOUND);

        let post_res = serve_spa(&dir, Method::POST, "/apps".parse().unwrap()).await;
        assert_eq!(post_res.status(), StatusCode::NOT_FOUND);

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[tokio::test]
    async fn serves_default_and_custom_theme_css() {
        let default_res = serve_theme(None, false).await;
        assert_eq!(default_res.status(), StatusCode::OK);
        assert_eq!(
            default_res.headers().get(header::CONTENT_TYPE).unwrap(),
            "text/css; charset=utf-8"
        );

        let dir = std::env::temp_dir().join(format!("mstack-theme-{}", Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let file = dir.join("spectrum.css");
        std::fs::write(&file, ":root { --primary: #0265dc; }\n").unwrap();
        let custom_res = serve_theme(Some(&file), false).await;
        assert_eq!(custom_res.status(), StatusCode::OK);
        assert_eq!(
            custom_res.headers().get(header::CONTENT_TYPE).unwrap(),
            "text/css; charset=utf-8"
        );
        let _ = std::fs::remove_dir_all(&dir);
    }
}
