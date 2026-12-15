//! Native Turso (Rust SQLite rewrite) database helper with `PRAGMA user_version`
//! migrations, MVCC (`BEGIN CONCURRENT`) with conflict retry, atomic `VACUUM INTO`
//! online backups, and an optional built-in periodic backup worker.

use std::{
    future::Future,
    path::{Path, PathBuf},
    time::{Duration, SystemTime},
};

use anyhow::Result;
use chrono::Utc;
use turso::{Builder, Connection, Database};

const TX_MAX_ATTEMPTS: u32 = 4;

/// Default interval between automatic online backups (6 hours).
pub const DEFAULT_BACKUP_INTERVAL_MINS: u64 = 360;

/// Default number of timestamped snapshots kept in the local backup directory.
pub const DEFAULT_BACKUP_KEEP: usize = 48;

/// Configuration for the built-in periodic `VACUUM INTO` backup worker.
#[derive(Debug, Clone)]
pub struct BackupConfig {
    pub dir: PathBuf,
    pub prefix: String,
    pub interval: Duration,
    pub keep: usize,
}

impl BackupConfig {
    /// Reads backup worker settings from environment variables:
    /// - `MSTACK_BACKUP_INTERVAL_MINS`: interval in minutes (default `360`; `0`/`off`/`false` disables).
    /// - `MSTACK_BACKUP_DIR`: destination directory (default `default_dir`).
    /// - `MSTACK_BACKUP_KEEP`: number of timestamped snapshots to keep locally (default `48`).
    #[allow(dead_code)]
    pub fn from_env(default_dir: PathBuf, default_prefix: &str) -> Option<Self> {
        let interval_mins = match std::env::var("MSTACK_BACKUP_INTERVAL_MINS") {
            Ok(raw) => {
                let trimmed = raw.trim();
                if trimmed.is_empty() {
                    DEFAULT_BACKUP_INTERVAL_MINS
                } else if matches!(
                    trimmed.to_ascii_lowercase().as_str(),
                    "0" | "off" | "false" | "disabled"
                ) {
                    return None;
                } else if let Ok(mins) = trimmed.parse::<u64>()
                    && mins > 0
                {
                    mins
                } else {
                    tracing::warn!(
                        value = %trimmed,
                        default = DEFAULT_BACKUP_INTERVAL_MINS,
                        "invalid MSTACK_BACKUP_INTERVAL_MINS, using default"
                    );
                    DEFAULT_BACKUP_INTERVAL_MINS
                }
            }
            Err(_) => DEFAULT_BACKUP_INTERVAL_MINS,
        };

        let dir = std::env::var("MSTACK_BACKUP_DIR")
            .ok()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .map(PathBuf::from)
            .unwrap_or(default_dir);

        let keep = std::env::var("MSTACK_BACKUP_KEEP")
            .ok()
            .and_then(|s| s.trim().parse::<usize>().ok())
            .filter(|&n| n > 0)
            .unwrap_or(DEFAULT_BACKUP_KEEP);

        Some(Self {
            dir,
            prefix: default_prefix.to_string(),
            interval: Duration::from_secs(interval_mins.saturating_mul(60)),
            keep,
        })
    }
}

/// Metadata returned by a completed periodic backup snapshot.
#[derive(Debug, Clone)]
#[allow(dead_code)]
pub struct BackupSnapshot {
    pub path: PathBuf,
    pub latest_path: PathBuf,
    pub size_bytes: u64,
    pub pruned: usize,
}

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

    /// Creates a consistent, atomically replaced point-in-time snapshot using `VACUUM INTO`.
    /// Writes into a hidden sibling `.tmp` file first and renames it into place so external
    /// backup tools (Veeam, restic, rsync) never observe a partially written file.
    pub async fn backup_to(&self, dest: &Path) -> Result<u64> {
        let parent = dest.parent().unwrap_or_else(|| Path::new("."));
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
        let file_name = dest
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("backup.db");
        let tmp = parent.join(format!(".{file_name}.{}.tmp", std::process::id()));
        if tmp.exists() {
            let _ = std::fs::remove_file(&tmp);
        }

        let conn = self.connect()?;
        let escaped = tmp.to_string_lossy().replace('\'', "''");
        if let Err(err) = conn.execute(&format!("VACUUM INTO '{escaped}'"), ()).await {
            let _ = std::fs::remove_file(&tmp);
            return Err(err.into());
        }

        let size = std::fs::metadata(&tmp)?.len();
        std::fs::rename(&tmp, dest)?;
        Ok(size)
    }

    /// Creates a timestamped snapshot (`<prefix>-<YYYYMMDDTHHMMSSZ>.db`), atomically updates
    /// `<prefix>-latest.db`, and prunes older snapshots beyond `keep`.
    #[allow(dead_code)]
    pub async fn run_backup_once(
        &self,
        dir: &Path,
        prefix: &str,
        keep: usize,
    ) -> Result<BackupSnapshot> {
        std::fs::create_dir_all(dir)?;
        let ts = Utc::now().format("%Y%m%dT%H%M%SZ");
        let path = dir.join(format!("{prefix}-{ts}.db"));
        let size_bytes = self.backup_to(&path).await?;

        let latest_path = dir.join(format!("{prefix}-latest.db"));
        let latest_tmp = dir.join(format!(".{prefix}-latest.{}.tmp", std::process::id()));
        if latest_tmp.exists() {
            let _ = std::fs::remove_file(&latest_tmp);
        }
        if std::fs::hard_link(&path, &latest_tmp).is_err() {
            std::fs::copy(&path, &latest_tmp)?;
        }
        std::fs::rename(&latest_tmp, &latest_path)?;

        let pruned = prune_backups(dir, prefix, keep.max(1))?;
        Ok(BackupSnapshot {
            path,
            latest_path,
            size_bytes,
            pruned,
        })
    }

    /// Spawns a background task that creates periodic online `VACUUM INTO` snapshots.
    /// Runs an initial backup shortly after startup if `<prefix>-latest.db` is missing or
    /// older than `config.interval`, then repeats on `config.interval`.
    #[allow(dead_code)]
    pub fn spawn_backup_worker(&self, config: BackupConfig) -> tokio::task::JoinHandle<()> {
        let db = self.clone();
        tracing::info!(
            dir = %config.dir.display(),
            prefix = %config.prefix,
            interval_mins = config.interval.as_secs() / 60,
            keep = config.keep,
            "automatic online DB backups enabled"
        );
        tokio::spawn(async move {
            let initial_delay = initial_backup_delay(&config);
            tokio::time::sleep(initial_delay).await;
            log_backup_run(&db, &config).await;

            let mut ticker = tokio::time::interval(config.interval);
            ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
            ticker.tick().await; // consume immediate first tick
            loop {
                ticker.tick().await;
                log_backup_run(&db, &config).await;
            }
        })
    }
}

#[allow(dead_code)]
async fn log_backup_run(db: &Db, config: &BackupConfig) {
    match db
        .run_backup_once(&config.dir, &config.prefix, config.keep)
        .await
    {
        Ok(snap) => {
            tracing::info!(
                path = %snap.path.display(),
                latest = %snap.latest_path.display(),
                size_bytes = snap.size_bytes,
                pruned = snap.pruned,
                "automatic DB backup completed"
            );
        }
        Err(err) => {
            tracing::warn!(
                dir = %config.dir.display(),
                prefix = %config.prefix,
                %err,
                "automatic DB backup failed"
            );
        }
    }
}

#[allow(dead_code)]
fn initial_backup_delay(config: &BackupConfig) -> Duration {
    const STARTUP_GRACE: Duration = Duration::from_secs(5);
    let latest = config.dir.join(format!("{}-latest.db", config.prefix));
    let Ok(meta) = std::fs::metadata(latest) else {
        return STARTUP_GRACE;
    };
    let Ok(modified) = meta.modified() else {
        return STARTUP_GRACE;
    };
    let Ok(age) = SystemTime::now().duration_since(modified) else {
        return STARTUP_GRACE;
    };
    if age >= config.interval {
        STARTUP_GRACE
    } else {
        config.interval.saturating_sub(age).max(STARTUP_GRACE)
    }
}

#[allow(dead_code)]
fn prune_backups(dir: &Path, prefix: &str, keep: usize) -> Result<usize> {
    let head = format!("{prefix}-");
    let mut snapshots: Vec<PathBuf> = std::fs::read_dir(dir)?
        .filter_map(|entry| entry.ok())
        .map(|entry| entry.path())
        .filter(|path| {
            let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
                return false;
            };
            name.strip_prefix(&head)
                .and_then(|tail| tail.strip_suffix(".db"))
                .is_some_and(|stamp| {
                    stamp.len() == 16
                        && chrono::NaiveDateTime::parse_from_str(stamp, "%Y%m%dT%H%M%SZ").is_ok()
                })
        })
        .collect();

    snapshots.sort();
    let excess = snapshots.len().saturating_sub(keep);
    let mut removed = 0;
    for old in snapshots.into_iter().take(excess) {
        if std::fs::remove_file(&old).is_ok() {
            removed += 1;
        }
    }
    Ok(removed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn migrates_backs_up_and_runs_concurrent_transactions() -> Result<()> {
        let dir = std::env::temp_dir().join(format!("mstack-db-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let db = Db::open(&dir.join("app.db").to_string_lossy()).await?;
        db.migrate(&["CREATE TABLE items (id TEXT PRIMARY KEY);"])
            .await?;
        // Repeating migrations is a no-op.
        db.migrate(&["CREATE TABLE items (id TEXT PRIMARY KEY);"])
            .await?;

        let c1 = db.connect()?;
        let c2 = db.connect()?;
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
        r1?;
        r2?;

        let snap = dir.join("snap.db");
        let bytes = db.backup_to(&snap).await?;
        assert!(bytes > 0);

        // Verify periodic snapshot helper, latest alias, retention pruning, and restore readability.
        let backups_dir = dir.join("backups");
        std::fs::create_dir_all(&backups_dir)?;
        std::fs::write(backups_dir.join("app-20260101T000000Z.db"), b"old1")?;
        std::fs::write(backups_dir.join("app-20260102T000000Z.db"), b"old2")?;
        std::fs::write(backups_dir.join("other-20260101T000000Z.db"), b"keep")?;

        std::fs::write(backups_dir.join("app-manual.db"), b"keep")?;
        std::fs::write(backups_dir.join("app-other-20260101T000000Z.db"), b"keep")?;
        let res = db.run_backup_once(&backups_dir, "app", 2).await?;
        assert!(res.size_bytes > 0);
        assert!(res.path.exists());
        assert!(res.latest_path.exists());
        assert_eq!(res.pruned, 1);
        assert!(backups_dir.join("app-manual.db").exists());
        assert!(backups_dir.join("app-other-20260101T000000Z.db").exists());
        assert!(!backups_dir.join("app-20260101T000000Z.db").exists());
        assert!(backups_dir.join("app-20260102T000000Z.db").exists());
        assert!(backups_dir.join("other-20260101T000000Z.db").exists());

        // Restore check: open the latest snapshot and query the backed-up rows.
        let restored = Db::open(&res.latest_path.to_string_lossy()).await?;
        let rconn = restored.connect()?;
        let mut rows = rconn.query("SELECT COUNT(*) FROM items", ()).await?;
        let row = rows
            .next()
            .await?
            .ok_or_else(|| anyhow::anyhow!("missing count row"))?;
        let count: i64 = row.get(0)?;
        assert_eq!(count, 2);

        let _ = std::fs::remove_dir_all(&dir);
        Ok(())
    }
}
