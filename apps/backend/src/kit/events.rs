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
use turso::Connection;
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
    last_error TEXT
);
CREATE INDEX IF NOT EXISTS idx_outbox_pending ON outbox (delivered_at, created_at);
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
    conn: &Connection,
    source: &str,
    topic: &str,
    actor_sub: Option<&str>,
    data: Value,
) -> Result<Emitted> {
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();
    let payload = build_payload(&id, source, topic, actor_sub, &now, data);
    conn.execute(
        "INSERT INTO outbox (id, source, topic, actor_sub, payload, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        (
            id.as_str(),
            source,
            topic,
            actor_sub,
            payload.as_str(),
            now.as_str(),
        ),
    )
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

pub fn spawn_worker(db: Db, http: reqwest::Client, webhook_url: String, secret: String) {
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_millis(500));
        loop {
            interval.tick().await;
            if let Err(error) = deliver_batch(&db, &http, &webhook_url, &secret).await {
                tracing::warn!(%error, "outbox delivery tick failed");
            }
        }
    });
}

async fn deliver_batch(
    db: &Db,
    http: &reqwest::Client,
    webhook_url: &str,
    secret: &str,
) -> Result<()> {
    let conn = db.connect()?;
    let mut rows = conn
        .query(
            "SELECT id, source, topic, payload, attempts FROM outbox \
             WHERE delivered_at IS NULL AND attempts < 10 ORDER BY created_at LIMIT 20",
            (),
        )
        .await?;
    let mut pending = Vec::new();
    while let Some(row) = rows.next().await? {
        pending.push((
            row.get::<String>(0)?,
            row.get::<String>(1)?,
            row.get::<String>(2)?,
            row.get::<String>(3)?,
            row.get::<i64>(4)?,
        ));
    }
    drop(rows);

    for (id, source, topic, payload, attempts) in pending {
        let ts = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |d| d.as_secs())
            .to_string();
        let sig = sign(secret, &ts, &payload)?;
        let res = http
            .post(webhook_url)
            .timeout(Duration::from_secs(5))
            .header("content-type", "application/json")
            .header("x-mstack-event-id", &id)
            .header("x-mstack-source", &source)
            .header("x-mstack-topic", &topic)
            .header("x-mstack-timestamp", &ts)
            .header("x-mstack-signature", &sig)
            .body(payload)
            .send()
            .await;

        match res {
            Ok(resp) if resp.status().is_success() => {
                let now = Utc::now().to_rfc3339();
                conn.execute(
                    "UPDATE outbox SET delivered_at = ?1, attempts = ?2, last_error = NULL WHERE id = ?3",
                    (now.as_str(), attempts + 1, id.as_str()),
                )
                .await?;
                tracing::info!(event_id = %id, %source, %topic, "delivered event webhook");
            }
            Ok(resp) => {
                let err = format!("HTTP {}", resp.status());
                conn.execute(
                    "UPDATE outbox SET attempts = ?1, last_error = ?2 WHERE id = ?3",
                    (attempts + 1, err.as_str(), id.as_str()),
                )
                .await?;
                tracing::warn!(event_id = %id, %source, %topic, %err, "event webhook refused");
            }
            Err(error) => {
                let err = error.to_string();
                conn.execute(
                    "UPDATE outbox SET attempts = ?1, last_error = ?2 WHERE id = ?3",
                    (attempts + 1, err.as_str(), id.as_str()),
                )
                .await?;
                tracing::warn!(event_id = %id, %source, %topic, %err, "event webhook failed");
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hmac_sign_and_verify() {
        let payload = build_payload(
            "evt-1",
            "https://cms-blog.example.com",
            "headcode.published",
            Some("user_1"),
            "2026-11-26T00:00:00Z",
            json!({ "entries": 3 }),
        );
        let parsed: Value = serde_json::from_str(&payload).unwrap();
        assert_eq!(parsed["source"], "https://cms-blog.example.com");
        assert_eq!(parsed["topic"], "headcode.published");

        let sig = sign("secret", "1700000000", &payload).unwrap();
        assert!(verify("secret", "1700000000", &payload, &sig));
        assert!(!verify("wrong", "1700000000", &payload, &sig));
        assert!(!verify("secret", "1700000001", &payload, &sig));
    }
}
