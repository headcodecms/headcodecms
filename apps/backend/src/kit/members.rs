//! Zero-PII membership, one-time invite tokens, last-admin protection, and audit log.
//! Stores only `(iss, sub)` pairs — never email addresses or profile data.

use std::fmt::Write as _;

use anyhow::Result;
use chrono::{Duration, Utc};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use turso::Connection;
use uuid::Uuid;

use crate::kit::auth::Caller;

pub const MIGRATION_SQL: &str = "
CREATE TABLE IF NOT EXISTS members (
    iss TEXT NOT NULL,
    sub TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('editor', 'admin')),
    label TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL,
    PRIMARY KEY (iss, sub)
);
CREATE TABLE IF NOT EXISTS invites (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL CHECK (role IN ('editor', 'admin')),
    label TEXT NOT NULL DEFAULT '',
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL,
    redeemed_at TEXT,
    redeemed_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_invites_open ON invites (redeemed_at, expires_at);
CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_sub TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT NOT NULL,
    created_at TEXT NOT NULL
);
";

#[derive(
    Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Deserialize, Serialize, JsonSchema,
)]
#[serde(rename_all = "lowercase")]
pub enum Role {
    Editor,
    Admin,
}

impl Role {
    pub fn as_str(self) -> &'static str {
        match self {
            Role::Editor => "editor",
            Role::Admin => "admin",
        }
    }

    pub fn parse(value: &str) -> Option<Self> {
        match value {
            "editor" => Some(Role::Editor),
            "admin" => Some(Role::Admin),
            _ => None,
        }
    }
}

#[derive(Clone, Debug, Serialize, JsonSchema)]
pub struct Member {
    pub iss: String,
    pub sub: String,
    pub role: Role,
    pub label: String,
    pub created_at: String,
}

#[derive(Clone, Debug, Serialize, JsonSchema)]
pub struct InviteInfo {
    pub id: String,
    pub role: Role,
    pub label: String,
    pub expires_at: String,
    pub created_at: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum MemberUpdate {
    Updated,
    NotFound,
    LastAdmin,
}

pub fn hash_token(token: &str) -> String {
    let digest = Sha256::digest(token.as_bytes());
    let mut hex = String::with_capacity(digest.len() * 2);
    for byte in digest {
        let _ = write!(&mut hex, "{byte:02x}");
    }
    hex
}

fn new_token() -> String {
    format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple())
}

pub async fn role(conn: &Connection, caller: &Caller) -> Result<Option<Role>> {
    let mut rows = conn
        .query(
            "SELECT role FROM members WHERE iss = ?1 AND sub = ?2",
            (caller.iss.as_str(), caller.sub.as_str()),
        )
        .await?;
    let Some(row) = rows.next().await? else {
        return Ok(None);
    };
    let raw: String = row.get(0)?;
    Ok(Role::parse(&raw))
}

pub async fn list_members(conn: &Connection) -> Result<Vec<Member>> {
    let mut rows = conn
        .query(
            "SELECT iss, sub, role, label, created_at FROM members ORDER BY created_at, sub",
            (),
        )
        .await?;
    let mut out = Vec::new();
    while let Some(row) = rows.next().await? {
        let role_raw: String = row.get(2)?;
        if let Some(role) = Role::parse(&role_raw) {
            out.push(Member {
                iss: row.get(0)?,
                sub: row.get(1)?,
                role,
                label: row.get(3)?,
                created_at: row.get(4)?,
            });
        }
    }
    Ok(out)
}

pub async fn list_open_invites(conn: &Connection) -> Result<Vec<InviteInfo>> {
    let now = Utc::now().to_rfc3339();
    let mut rows = conn
        .query(
            "SELECT id, role, label, expires_at, created_at FROM invites \
             WHERE redeemed_at IS NULL AND expires_at > ?1 ORDER BY created_at DESC",
            [now.as_str()],
        )
        .await?;
    let mut out = Vec::new();
    while let Some(row) = rows.next().await? {
        let role_raw: String = row.get(1)?;
        if let Some(role) = Role::parse(&role_raw) {
            out.push(InviteInfo {
                id: row.get(0)?,
                role,
                label: row.get(2)?,
                expires_at: row.get(3)?,
                created_at: row.get(4)?,
            });
        }
    }
    Ok(out)
}

pub async fn count_admins(conn: &Connection) -> Result<i64> {
    let mut rows = conn
        .query("SELECT COUNT(*) FROM members WHERE role = 'admin'", ())
        .await?;
    let Some(row) = rows.next().await? else {
        return Ok(0);
    };
    Ok(row.get(0)?)
}

/// Creates a hashed one-time invite token. Returns the metadata and the raw token once.
pub async fn create_invite(
    conn: &Connection,
    role: Role,
    label: &str,
    ttl_hours: i64,
    actor_sub: &str,
) -> Result<(InviteInfo, String)> {
    let id = Uuid::new_v4().to_string();
    let raw_token = new_token();
    let token_hash = hash_token(&raw_token);
    let now = Utc::now();
    let created_at = now.to_rfc3339();
    let expires_at = (now + Duration::hours(ttl_hours.clamp(1, 24 * 30))).to_rfc3339();
    let label = label.trim().to_string();

    conn.execute(
        "INSERT INTO invites (id, token_hash, role, label, expires_at, created_at, created_by) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        (
            id.as_str(),
            token_hash.as_str(),
            role.as_str(),
            label.as_str(),
            expires_at.as_str(),
            created_at.as_str(),
            actor_sub,
        ),
    )
    .await?;

    audit(
        conn,
        actor_sub,
        "invite_create",
        serde_json::json!({ "invite_id": id, "role": role, "label": label, "expires_at": expires_at }),
    )
    .await?;

    Ok((
        InviteInfo {
            id,
            role,
            label,
            expires_at,
            created_at,
        },
        raw_token,
    ))
}

/// Redeems an open, unexpired one-time invite for `caller`.
/// Call inside a transaction so redemption and role grant commit atomically.
pub async fn redeem_invite(
    conn: &Connection,
    caller: &Caller,
    raw_token: &str,
) -> Result<Option<Member>> {
    let token_hash = hash_token(raw_token.trim());
    let now = Utc::now().to_rfc3339();

    let mut rows = conn
        .query(
            "SELECT id, role, label, created_by FROM invites \
             WHERE token_hash = ?1 AND redeemed_at IS NULL AND expires_at > ?2",
            (token_hash.as_str(), now.as_str()),
        )
        .await?;
    let Some(row) = rows.next().await? else {
        return Ok(None);
    };
    let invite_id: String = row.get(0)?;
    let role_raw: String = row.get(1)?;
    let label: String = row.get(2)?;
    let created_by: String = row.get(3)?;
    drop(rows);

    let Some(invite_role) = Role::parse(&role_raw) else {
        return Ok(None);
    };

    // Keep the higher role if the caller is already a member.
    let existing = role(conn, caller).await?;
    let final_role = existing.map_or(invite_role, |r| r.max(invite_role));

    conn.execute(
        "INSERT INTO members (iss, sub, role, label, created_at, created_by) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6) \
         ON CONFLICT (iss, sub) DO UPDATE SET \
           role = excluded.role, \
           label = CASE WHEN members.label = '' THEN excluded.label ELSE members.label END",
        (
            caller.iss.as_str(),
            caller.sub.as_str(),
            final_role.as_str(),
            label.as_str(),
            now.as_str(),
            created_by.as_str(),
        ),
    )
    .await?;

    conn.execute(
        "UPDATE invites SET redeemed_at = ?1, redeemed_by = ?2 WHERE id = ?3",
        (now.as_str(), caller.sub.as_str(), invite_id.as_str()),
    )
    .await?;

    audit(
        conn,
        &caller.sub,
        "invite_redeem",
        serde_json::json!({ "invite_id": invite_id, "role": final_role }),
    )
    .await?;

    Ok(Some(Member {
        iss: caller.iss.clone(),
        sub: caller.sub.clone(),
        role: final_role,
        label,
        created_at: now,
    }))
}

pub async fn revoke_invite(conn: &Connection, id: &str, actor_sub: &str) -> Result<bool> {
    let deleted = conn
        .execute(
            "DELETE FROM invites WHERE id = ?1 AND redeemed_at IS NULL",
            [id],
        )
        .await?;
    if deleted > 0 {
        audit(
            conn,
            actor_sub,
            "invite_revoke",
            serde_json::json!({ "invite_id": id }),
        )
        .await?;
    }
    Ok(deleted > 0)
}

/// Direct member grant (for CLI / tests).
pub async fn upsert_member(
    conn: &Connection,
    iss: &str,
    sub: &str,
    role: Role,
    label: &str,
    actor_sub: &str,
) -> Result<()> {
    let iss = iss.trim_end_matches('/');
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO members (iss, sub, role, label, created_at, created_by) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6) \
         ON CONFLICT (iss, sub) DO UPDATE SET role = excluded.role, label = excluded.label",
        (
            iss,
            sub,
            role.as_str(),
            label.trim(),
            now.as_str(),
            actor_sub,
        ),
    )
    .await?;
    audit(
        conn,
        actor_sub,
        "member_upsert",
        serde_json::json!({ "iss": iss, "sub": sub, "role": role }),
    )
    .await?;
    Ok(())
}

/// Updates an existing member's role. Call inside a transaction; refuses to remove the last admin.
pub async fn set_role(
    conn: &Connection,
    iss: &str,
    sub: &str,
    new_role: Role,
    actor_sub: &str,
) -> Result<MemberUpdate> {
    let iss = iss.trim_end_matches('/');
    let mut rows = conn
        .query(
            "SELECT role FROM members WHERE iss = ?1 AND sub = ?2",
            (iss, sub),
        )
        .await?;
    let Some(row) = rows.next().await? else {
        return Ok(MemberUpdate::NotFound);
    };
    let current_raw: String = row.get(0)?;
    drop(rows);

    let current = Role::parse(&current_raw);
    if current == Some(Role::Admin) && new_role != Role::Admin && count_admins(conn).await? <= 1 {
        return Ok(MemberUpdate::LastAdmin);
    }

    conn.execute(
        "UPDATE members SET role = ?1 WHERE iss = ?2 AND sub = ?3",
        (new_role.as_str(), iss, sub),
    )
    .await?;
    audit(
        conn,
        actor_sub,
        "member_role",
        serde_json::json!({ "iss": iss, "sub": sub, "role": new_role }),
    )
    .await?;
    Ok(MemberUpdate::Updated)
}

/// Removes a member. Call inside a transaction; refuses to remove the last admin.
pub async fn revoke_member(
    conn: &Connection,
    iss: &str,
    sub: &str,
    actor_sub: &str,
) -> Result<MemberUpdate> {
    let iss = iss.trim_end_matches('/');
    let mut rows = conn
        .query(
            "SELECT role FROM members WHERE iss = ?1 AND sub = ?2",
            (iss, sub),
        )
        .await?;
    let Some(row) = rows.next().await? else {
        return Ok(MemberUpdate::NotFound);
    };
    let current_raw: String = row.get(0)?;
    drop(rows);

    if Role::parse(&current_raw) == Some(Role::Admin) && count_admins(conn).await? <= 1 {
        return Ok(MemberUpdate::LastAdmin);
    }

    conn.execute(
        "DELETE FROM members WHERE iss = ?1 AND sub = ?2",
        (iss, sub),
    )
    .await?;
    audit(
        conn,
        actor_sub,
        "member_revoke",
        serde_json::json!({ "iss": iss, "sub": sub }),
    )
    .await?;
    Ok(MemberUpdate::Updated)
}

pub async fn audit(conn: &Connection, actor_sub: &str, action: &str, detail: Value) -> Result<()> {
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO audit_log (actor_sub, action, detail, created_at) VALUES (?1, ?2, ?3, ?4)",
        (actor_sub, action, detail.to_string().as_str(), now.as_str()),
    )
    .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::kit::db::Db;

    #[tokio::test]
    async fn invite_redeem_and_last_admin_guard() {
        let dir = std::env::temp_dir().join(format!("mstack-members-{}", Uuid::new_v4()));
        let db = Db::open(dir.join("test.db").to_str().unwrap())
            .await
            .unwrap();
        db.migrate(&[MIGRATION_SQL]).await.unwrap();
        let conn = db.connect().unwrap();

        let admin = Caller {
            iss: "https://auth.example.com".into(),
            sub: "admin-1".into(),
            role: None,
            client_id: Some("test-client".into()),
        };
        let editor = Caller {
            iss: "https://auth.example.com".into(),
            sub: "editor-1".into(),
            role: None,
            client_id: Some("test-client".into()),
        };

        let (_, admin_token) = create_invite(&conn, Role::Admin, "Owner", 24, "cli")
            .await
            .unwrap();
        let redeemed = redeem_invite(&conn, &admin, &admin_token).await.unwrap();
        assert_eq!(redeemed.unwrap().role, Role::Admin);
        // One-time token cannot be redeemed twice.
        assert!(
            redeem_invite(&conn, &editor, &admin_token)
                .await
                .unwrap()
                .is_none()
        );

        // Last admin cannot be demoted or revoked.
        assert_eq!(
            set_role(&conn, &admin.iss, &admin.sub, Role::Editor, &admin.sub)
                .await
                .unwrap(),
            MemberUpdate::LastAdmin
        );
        assert_eq!(
            revoke_member(&conn, &admin.iss, &admin.sub, &admin.sub)
                .await
                .unwrap(),
            MemberUpdate::LastAdmin
        );

        // Invite editor, promote to admin, then revoke self.
        let (_, ed_token) = create_invite(&conn, Role::Editor, "Max", 24, &admin.sub)
            .await
            .unwrap();
        assert_eq!(
            redeem_invite(&conn, &editor, &ed_token)
                .await
                .unwrap()
                .unwrap()
                .role,
            Role::Editor
        );
        assert_eq!(role(&conn, &editor).await.unwrap(), Some(Role::Editor));
        assert_eq!(
            set_role(&conn, &editor.iss, &editor.sub, Role::Admin, &admin.sub)
                .await
                .unwrap(),
            MemberUpdate::Updated
        );
        assert_eq!(
            revoke_member(&conn, &editor.iss, &editor.sub, &editor.sub)
                .await
                .unwrap(),
            MemberUpdate::Updated
        );
        assert_eq!(role(&conn, &editor).await.unwrap(), None);

        let _ = std::fs::remove_dir_all(&dir);
    }
}
