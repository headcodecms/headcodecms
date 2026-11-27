//! Native Turso (Rust SQLite rewrite) database helper with `PRAGMA user_version`
//! migrations, MVCC (`BEGIN CONCURRENT`) with conflict retry, and `VACUUM INTO` online backups.

use std::{future::Future, path::Path, time::Duration};

use anyhow::Result;
use turso::{Builder, Connection, Database};

const TX_MAX_ATTEMPTS: u32 = 4;

fn is_retryable(err: &turso::Error) -> bool {
    let msg = err.to_string().to_ascii_lowercase();
    msg.contains("conflict") || msg.contains("busy") || msg.contains("locked")
}

/// Runs `work` inside a `BEGIN CONCURRENT` transaction, committing on `Ok` and rolling back on `Err`.
/// Retries automatically with short backoff when Turso MVCC reports a transient write conflict or busy state.
#[allow(dead_code)]
pub async fn transaction<T, E, F, Fut>(
    conn: &Connection,
    map_db: impl Fn(turso::Error) -> E,
    mut work: F,
) -> Result<T, E>
where
    F: FnMut() -> Fut,
    Fut: Future<Output = Result<T, E>>,
{
    for attempt in 0..TX_MAX_ATTEMPTS {
        if let Err(err) = conn.execute("BEGIN CONCURRENT", ()).await {
            if is_retryable(&err) && attempt + 1 < TX_MAX_ATTEMPTS {
                tokio::time::sleep(backoff(attempt)).await;
                continue;
            }
            return Err(map_db(err));
        }

        match work().await {
            Ok(value) => match conn.execute("COMMIT", ()).await {
                Ok(_) => return Ok(value),
                Err(err) => {
                    let _ = conn.execute("ROLLBACK", ()).await;
                    if is_retryable(&err) && attempt + 1 < TX_MAX_ATTEMPTS {
                        tracing::debug!(attempt = attempt + 1, %err, "retrying MVCC write conflict");
                        tokio::time::sleep(backoff(attempt)).await;
                        continue;
                    }
                    return Err(map_db(err));
                }
            },
            Err(err) => {
                let _ = conn.execute("ROLLBACK", ()).await;
                return Err(err);
            }
        }
    }
    unreachable!("TX_MAX_ATTEMPTS >= 1")
}

fn backoff(attempt: u32) -> Duration {
    Duration::from_millis(15 * (1u64 << attempt))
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
    async fn migrates_backs_up_and_runs_concurrent_transactions() {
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

        let c1 = db.connect().unwrap();
        let c2 = db.connect().unwrap();
        let (r1, r2) = tokio::join!(
            transaction(&c1, anyhow::Error::from, || async {
                c1.execute("INSERT INTO items (id) VALUES ('a')", ())
                    .await?;
                Ok(())
            }),
            transaction(&c2, anyhow::Error::from, || async {
                c2.execute("INSERT INTO items (id) VALUES ('b')", ())
                    .await?;
                Ok(())
            }),
        );
        r1.unwrap();
        r2.unwrap();

        let snap = dir.join("snap.db");
        let bytes = db.backup_to(&snap).await.unwrap();
        assert!(bytes > 0);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
