//! Transactional Pub/Sub event outbox with HMAC-SHA256 signed webhook delivery.
//! Works for user notifications, Vercel Eve / Mastra agent triggers, and cache revalidation.

use std::{
    fmt::Write as _,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use anyhow::Result;
use chrono::Utc;
use hmac::{Hmac, KeyInit, Mac};
use serde_json::{Value, json};
use sha2::Sha256;
use sqlx::PgConnection;
use tokio::sync::Notify;
use uuid::Uuid;

use crate::kit::db::Db;

pub const MIGRATION_SQL: &str = "
CREATE TABLE IF NOT EXISTS outbox (
    id TEXT PRIMARY KEY,
    source TEXT NOT NULL DEFAULT '',
    topic TEXT NOT NULL,
    actor_sub TEXT,
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    delivered_at TEXT,
    retry_at TIMESTAMPTZ,
    last_error TEXT
);
CREATE INDEX IF NOT EXISTS idx_outbox_pending ON outbox (created_at, id) WHERE delivered_at IS NULL AND attempts < 10;
";

/// Returned by [`emit`]: the event id and the exact JSON payload stored in the outbox.
#[derive(Clone, Debug)]
pub struct Emitted {
    pub id: String,
    #[allow(dead_code)]
    pub payload: String,
}

/// Records an event in the local outbox (call inside the same transaction as your write).
/// `source` identifies the emitting service instance (typically `MSTACK_URL`).
pub async fn emit(
    conn: &mut PgConnection,
    source: &str,
    topic: &str,
    actor_sub: Option<&str>,
    data: Value,
) -> Result<Emitted> {
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();
    let payload = build_payload(&id, source, topic, actor_sub, &now, data);
    sqlx::query(
        "INSERT INTO outbox (id, source, topic, actor_sub, payload, created_at)
                 VALUES ($1, $2, $3, $4, $5, $6)",
    )
    .bind(&id)
    .bind(source)
    .bind(topic)
    .bind(actor_sub)
    .bind(&payload)
    .bind(now)
    .execute(conn)
    .await?;
    Ok(Emitted { id, payload })
}

pub fn build_payload(
    event_id: &str,
    source: &str,
    topic: &str,
    actor_sub: Option<&str>,
    occurred_at: &str,
    data: Value,
) -> String {
    json!({
        "event_id": event_id,
        "source": source,
        "topic": topic,
        "actor_sub": actor_sub,
        "occurred_at": occurred_at,
        "data": data,
    })
    .to_string()
}

pub fn sign(secret: &str, timestamp: &str, body: &str) -> Result<String> {
    let mut mac = Hmac::<Sha256>::new_from_slice(secret.as_bytes())?;
    mac.update(timestamp.as_bytes());
    mac.update(b".");
    mac.update(body.as_bytes());
    let bytes = mac.finalize().into_bytes();
    let mut hex = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        let _ = write!(&mut hex, "{b:02x}");
    }
    Ok(format!("sha256={hex}"))
}

/// Constant-time signature verification for webhook receivers.
#[allow(dead_code)]
pub fn verify(secret: &str, timestamp: &str, body: &str, signature: &str) -> bool {
    let Some(hex_sig) = signature.strip_prefix("sha256=") else {
        return false;
    };
    let Ok(mut mac) = Hmac::<Sha256>::new_from_slice(secret.as_bytes()) else {
        return false;
    };
    mac.update(timestamp.as_bytes());
    mac.update(b".");
    mac.update(body.as_bytes());
    let Some(given) = decode_hex(hex_sig) else {
        return false;
    };
    mac.verify_slice(&given).is_ok()
}

fn decode_hex(s: &str) -> Option<Vec<u8>> {
    if !s.len().is_multiple_of(2) {
        return None;
    }
    (0..s.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&s[i..i + 2], 16).ok())
        .collect()
}

/// Sends one signed mstack event webhook immediately (e.g. for synchronous cache revalidation).
/// Returns `true` if the receiver answered 2xx.
#[allow(dead_code)]
pub async fn deliver_once(
    http: &reqwest::Client,
    webhook_url: &str,
    secret: &str,
    event_id: &str,
    source: &str,
    topic: &str,
    payload: &str,
) -> bool {
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs())
        .to_string();
    let Ok(sig) = sign(secret, &ts, payload) else {
        return false;
    };
    let res = http
        .post(webhook_url)
        .timeout(Duration::from_secs(5))
        .header("content-type", "application/json")
        .header("x-mstack-event-id", event_id)
        .header("x-mstack-source", source)
        .header("x-mstack-topic", topic)
        .header("x-mstack-timestamp", &ts)
        .header("x-mstack-signature", &sig)
        .body(payload.to_string())
        .send()
        .await;
    match res {
        Ok(resp) if resp.status().is_success() => true,
        Ok(resp) => {
            tracing::warn!(%webhook_url, %topic, status = %resp.status(), "webhook refused");
            false
        }
        Err(error) => {
            tracing::warn!(%webhook_url, %topic, %error, "webhook failed");
            false
        }
    }
}

// One service per process. Persist before waking; the periodic pass covers restarts
// and events written by another replica.
static READY: Notify = Notify::const_new();

#[allow(dead_code)]
pub fn wake() {
    READY.notify_one();
}

pub fn spawn_worker(db: Db, http: reqwest::Client, webhook_url: String, secret: String) {
    tokio::spawn(async move {
        loop {
            let delay = match deliver_next(&db, &http, &webhook_url, &secret).await {
                Ok(true) => continue,
                Ok(false) => 30,
                Err(error) => {
                    tracing::warn!(%error, "outbox delivery failed");
                    5
                }
            };
            tokio::select! {
                _ = READY.notified() => {},
                _ = tokio::time::sleep(Duration::from_secs(delay)) => {},
            }
        }
    });
}

async fn deliver_next(db: &Db, http: &reqwest::Client, url: &str, secret: &str) -> Result<bool> {
    // Atomically lease one event. The HTTP request runs outside the transaction.
    let pending = sqlx::query_as::<_, (String, String, String, String, i32)>(
        "UPDATE outbox SET retry_at = now() + interval '30 seconds' * power(2, least(attempts, 6)), attempts = attempts + 1
         WHERE id = (
             SELECT id FROM outbox WHERE delivered_at IS NULL AND attempts < 10
             AND (retry_at IS NULL OR retry_at <= now())
             ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
         ) RETURNING id, source, topic, payload, attempts",
    )
    .fetch_optional(db)
    .await?;
    let Some((id, source, topic, payload, attempt)) = pending else {
        return Ok(false);
    };
    let ok = deliver_once(http, url, secret, &id, &source, &topic, &payload).await;
    sqlx::query(
        "UPDATE outbox SET delivered_at = $1, last_error = $2 WHERE id = $3 AND attempts = $4",
    )
    .bind(ok.then(|| Utc::now().to_rfc3339()))
    .bind((!ok).then_some("webhook failed"))
    .bind(id)
    .bind(attempt)
    .execute(db)
    .await?;
    Ok(true)
}
