use anyhow::Result;
use axum::{
    body::Bytes,
    extract::{Path, Query, State},
    http::{HeaderMap, HeaderValue, StatusCode, header},
    response::{IntoResponse, Response},
};
use chrono::Utc;
use serde::Deserialize;
use serde_json::json;
use turso::Connection;
use uuid::Uuid;

use crate::cms::{Cms, fetch_entries_prefix, fetch_entry, types::Media};
use crate::kit::{
    auth::Caller,
    members::{self, Role},
};

const MEDIA_TYPES: &[(&str, &str)] = &[
    ("image/jpeg", ".jpg"),
    ("image/png", ".png"),
    ("image/webp", ".webp"),
    ("image/avif", ".avif"),
    ("image/gif", ".gif"),
];

#[derive(Deserialize)]
pub struct LiveQuery {
    prefix: Option<String>,
}

/// `GET /live?prefix=blog/`: public live entries with their sections.
pub async fn live_list(State(cms): State<Cms>, Query(query): Query<LiveQuery>) -> Response {
    let conn = match cms.db.connect() {
        Ok(c) => c,
        Err(err) => return server_error(err),
    };
    match fetch_entries_prefix(&conn, "live", &query.prefix.unwrap_or_default()).await {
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
    let storage = cms.storage.clone();
    let key = file.clone();
    let loaded = tokio::task::spawn_blocking(move || storage.get(&key)).await;
    match loaded {
        Ok(Ok(Some(bytes))) => {
            let mut resp = (StatusCode::OK, bytes).into_response();
            if let Ok(ct) = HeaderValue::from_str(content_type) {
                resp.headers_mut().insert(header::CONTENT_TYPE, ct);
            }
            resp.headers_mut().insert(
                header::X_CONTENT_TYPE_OPTIONS,
                HeaderValue::from_static("nosniff"),
            );
            resp.headers_mut().insert(
                header::CACHE_CONTROL,
                HeaderValue::from_static("public, max-age=31536000, immutable"),
            );
            resp
        }
        Ok(Ok(None)) => StatusCode::NOT_FOUND.into_response(),
        Ok(Err(_)) => StatusCode::BAD_REQUEST.into_response(),
        Err(err) => server_error(err),
    }
}

/// `POST /media`: authenticated binary upload (Editor+), validated by magic bytes,
/// stored in local volume and indexed in Turso.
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
        return bad_request("Upload a JPEG, PNG, WebP, AVIF or GIF image.");
    };
    if body.is_empty() || !matches_magic_bytes(content_type, &body) {
        return bad_request("File content does not match the declared image type.");
    }

    let alt = headers
        .get("x-media-alt")
        .and_then(|v| v.to_str().ok())
        .map(percent_decode)
        .unwrap_or_default();
    let width = header_i64(&headers, "x-media-width");
    let height = header_i64(&headers, "x-media-height");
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

    let storage = cms.storage.clone();
    let put_key = pathname.clone();
    let put_bytes = body.clone();
    match tokio::task::spawn_blocking(move || storage.put(&put_key, &put_bytes)).await {
        Ok(Ok(_)) => {}
        Ok(Err(err)) => return server_error(err),
        Err(err) => return server_error(err),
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
        let storage = cms.storage.clone();
        let del_key = pathname.clone();
        let _ = tokio::task::spawn_blocking(move || storage.delete(&del_key)).await;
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

fn bad_request(message: &str) -> Response {
    (
        StatusCode::BAD_REQUEST,
        axum::Json(json!({ "error": message })),
    )
        .into_response()
}

fn header_i64(headers: &HeaderMap, name: &str) -> Option<i64> {
    headers
        .get(name)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.parse::<i64>().ok())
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

/// Checks image file magic bytes so non-image payloads (e.g. HTML/SVG) cannot spoof an image Content-Type.
fn matches_magic_bytes(content_type: &str, bytes: &[u8]) -> bool {
    match content_type {
        "image/jpeg" => bytes.starts_with(&[0xFF, 0xD8, 0xFF]),
        "image/png" => bytes.starts_with(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]),
        "image/gif" => bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a"),
        "image/webp" => bytes.len() >= 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP",
        "image/avif" => {
            bytes.len() >= 12
                && &bytes[4..8] == b"ftyp"
                && (&bytes[8..12] == b"avif"
                    || &bytes[8..12] == b"avis"
                    || &bytes[8..12] == b"mif1")
        }
        _ => false,
    }
}

/// Decodes `%XX` UTF-8 sequences sent by `encodeURIComponent` in `x-media-alt`.
fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%'
            && i + 2 < bytes.len()
            && let Ok(hex) = std::str::from_utf8(&bytes[i + 1..i + 3])
            && let Ok(byte) = u8::from_str_radix(hex, 16)
        {
            out.push(byte);
            i += 3;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_magic_bytes_and_rejects_spoofed_html() {
        let png = [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A, 0x00];
        let jpeg = [0xFF, 0xD8, 0xFF, 0xE0];
        let webp = b"RIFF\x24\x00\x00\x00WEBPVP8 ";
        let gif = b"GIF89a\x01\x00";
        let avif = b"\x00\x00\x00\x1cftypavif\x00\x00";
        let html = b"<script>alert(1)</script>";

        assert!(matches_magic_bytes("image/png", &png));
        assert!(matches_magic_bytes("image/jpeg", &jpeg));
        assert!(matches_magic_bytes("image/webp", webp));
        assert!(matches_magic_bytes("image/gif", gif));
        assert!(matches_magic_bytes("image/avif", avif));
        assert!(!matches_magic_bytes("image/png", html));
        assert!(!matches_magic_bytes("image/jpeg", html));
    }

    #[test]
    fn percent_decodes_utf8_alt_text() {
        assert_eq!(
            percent_decode("%C3%9Cber-uns-Stra%C3%9Fe%202026"),
            "Über-uns-Straße 2026"
        );
        assert_eq!(percent_decode("plain-name"), "plain-name");
    }
}
