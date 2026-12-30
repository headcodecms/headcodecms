//! One pool and one schema per service. The login role selects its own search_path.
use std::{env, time::Duration};

use anyhow::{Context, Result, ensure};
use sqlx::{
    PgPool, SqlStr,
    migrate::{Migration, MigrationType, Migrator},
    postgres::PgPoolOptions,
};

pub type Db = PgPool;

pub async fn open(migrations: &[&'static str]) -> Result<Option<Db>> {
    let url = env::var("DATABASE_URL").context("DATABASE_URL is required")?;
    let limit = env::var("MSTACK_DB_POOL_SIZE").map_or(Ok(2), |s| s.parse::<u32>())?;
    ensure!(limit > 0, "MSTACK_DB_POOL_SIZE must be positive");
    let pool = PgPoolOptions::new()
        .max_connections(limit)
        .idle_timeout(Duration::from_secs(15))
        .acquire_timeout(Duration::from_secs(5))
        .connect(&url)
        .await?;
    if env::args().nth(1).as_deref() == Some("--migrate") {
        migrate(&pool, migrations).await?;
        pool.close().await;
        return Ok(None);
    }
    let writable: Option<bool> =
        sqlx::query_scalar("SELECT has_schema_privilege(current_schema(), 'CREATE')")
            .fetch_one(&pool)
            .await?;
    ensure!(
        !writable.context("no accessible schema in search_path")?
            || env::var("MSTACK_ALLOW_DDL").as_deref() == Ok("1"),
        "use a restricted runtime role (MSTACK_ALLOW_DDL=1 is for local development only)"
    );
    check_schema(&pool, migrations).await?;
    Ok(Some(pool))
}

// Only an explicitly compatible tail may be unknown to a rolling-back binary.
const COMPATIBLE: &str = "service:backward-compatible";

async fn check_schema(pool: &Db, migrations: &[&'static str]) -> Result<()> {
    let applied: Vec<(i64, bool, Vec<u8>, String)> = sqlx::query_as(
        "SELECT version, success, checksum, description FROM _sqlx_migrations ORDER BY version",
    )
    .fetch_all(pool)
    .await
    .context("run --migrate with the deployment role first")?;
    ensure!(
        applied.len() >= migrations.len(),
        "pending migrations: run --migrate"
    );
    let expected = migrator(migrations);
    let mut steps = expected.iter();
    for (index, (version, success, checksum, description)) in applied.into_iter().enumerate() {
        ensure!(
            success && version == index as i64 + 1,
            "failed or missing migration at step {}",
            index + 1
        );
        match steps.next() {
            Some(step) => ensure!(
                step.checksum.as_ref() == checksum,
                "changed migration {version}"
            ),
            None => ensure!(
                description == COMPATIBLE,
                "migration {version} blocks rollback"
            ),
        }
    }
    Ok(())
}

fn migrator(migrations: &[&'static str]) -> Migrator {
    let steps = migrations
        .iter()
        .enumerate()
        .map(|(i, sql)| {
            Migration::new(
                i as i64 + 1,
                if sql.lines().next() == Some("-- backward-compatible") {
                    COMPATIBLE
                } else {
                    "service"
                }
                .into(),
                MigrationType::Simple,
                SqlStr::from_static(sql),
                false,
            )
        })
        .collect();
    Migrator::with_migrations(steps)
}

pub async fn migrate(pool: &Db, migrations: &[&'static str]) -> Result<()> {
    migrator(migrations).run(pool).await?;
    Ok(())
}

#[cfg(test)]
pub async fn test_db(migrations: &[&'static str]) -> Result<Db> {
    use sqlx::{AssertSqlSafe, postgres::PgConnectOptions};
    let options = env::var("TEST_DATABASE_URL")
        .context("TEST_DATABASE_URL must point to a disposable database")?
        .parse::<PgConnectOptions>()?;
    let schema = format!("test_{}", uuid::Uuid::new_v4().simple());
    let pool = PgPoolOptions::new()
        .max_connections(2)
        .connect_with(options.options([("search_path", schema.as_str())]))
        .await?;
    sqlx::query(AssertSqlSafe(format!("CREATE SCHEMA {schema}")))
        .execute(&pool)
        .await?;
    migrate(&pool, migrations).await?;
    Ok(pool)
}
