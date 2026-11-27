//! Native Turso (Rust SQLite rewrite) database helper with `PRAGMA user_version`
//! migrations, MVCC (`BEGIN CONCURRENT`), and `VACUUM INTO` online backups.

use std::{future::Future, path::Path};

use anyhow::Result;
use turso::{Builder, Connection, Database};

/// Runs `work` inside a `BEGIN CONCURRENT` transaction, committing on `Ok` and rolling back on `Err`.
#[allow(dead_code)]
pub async fn transaction<T, E, Fut>(
    conn: &Connection,
    map_db: impl Fn(turso::Error) -> E,
    work: Fut,
) -> Result<T, E>
where
    Fut: Future<Output = Result<T, E>>,
{
    conn.execute("BEGIN CONCURRENT", ())
        .await
        .map_err(&map_db)?;
    match work.await {
        Ok(value) => {
            conn.execute("COMMIT", ()).await.map_err(&map_db)?;
            Ok(value)
        }
        Err(err) => {
            let _ = conn.execute("ROLLBACK", ()).await;
            Err(err)
        }
    }
}

#[derive(Clone)]
pub struct Db {
    inner: Database,
}

impl Db {
    pub async fn open(path: &str) -> Result<Self> {
        if let Some(parent) = Path::new(path).parent()
            && !parent.as_os_str().is_empty()
        {
            std::fs::create_dir_all(parent)?;
        }
        let inner = Builder::new_local(path).build().await?;
        let conn = inner.connect()?;
        let _ = conn.execute("PRAGMA journal_mode = 'mvcc'", ()).await;
        Ok(Self { inner })
    }

    pub fn connect(&self) -> Result<Connection> {
        Ok(self.inner.connect()?)
    }

    /// Runs ordered SQL migrations tracked via `PRAGMA user_version`.
    pub async fn migrate(&self, migrations: &[&str]) -> Result<()> {
        let conn = self.connect()?;
        let mut rows = conn.query("PRAGMA user_version", ()).await?;
        let current: i64 = match rows.next().await? {
            Some(row) => row.get(0)?,
            None => 0,
        };
        drop(rows);

        for (idx, sql) in migrations.iter().enumerate() {
            let version = (idx + 1) as i64;
            if version <= current {
                continue;
            }
            tracing::info!(version, "applying database migration");
            conn.execute_batch(sql).await?;
            conn.execute(&format!("PRAGMA user_version = {version}"), ())
                .await?;
        }
        Ok(())
    }

    /// Creates a consistent point-in-time snapshot copy using `VACUUM INTO`.
    pub async fn backup_to(&self, dest: &Path) -> Result<u64> {
        if let Some(parent) = dest.parent() {
            std::fs::create_dir_all(parent)?;
        }
        if dest.exists() {
            std::fs::remove_file(dest)?;
        }
        let conn = self.connect()?;
        let escaped = dest.to_string_lossy().replace('\'', "''");
        conn.execute(&format!("VACUUM INTO '{escaped}'"), ())
            .await?;
        Ok(std::fs::metadata(dest)?.len())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn migrates_and_backs_up() {
        let dir = std::env::temp_dir().join("mstack-db-test");
        let _ = std::fs::remove_dir_all(&dir);
        let db = Db::open(dir.join("app.db").to_str().unwrap())
            .await
            .unwrap();
        db.migrate(&["CREATE TABLE items (id TEXT PRIMARY KEY);"])
            .await
            .unwrap();
        // Repeating migrations is a no-op.
        db.migrate(&["CREATE TABLE items (id TEXT PRIMARY KEY);"])
            .await
            .unwrap();
        let snap = dir.join("snap.db");
        let bytes = db.backup_to(&snap).await.unwrap();
        assert!(bytes > 0);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
