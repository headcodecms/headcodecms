use std::path::PathBuf;

use anyhow::{Context, Result, anyhow, bail};
use axum::{Json, response::Redirect, routing::get};
use chrono::Utc;
use headcode::{
    MIGRATIONS,
    cms::{
        Cms, content_tx, load_schema, push_schema,
        schema::{Schema, Section},
    },
    env,
    kit::{
        auth::Auth,
        db::{self, Db},
        events,
        mcp::{self, SessionMode},
        members::{self, Role},
        skills, spa,
        storage::LocalStorage,
    },
    router,
};
use serde::Deserialize;

const USAGE: &str = "usage: headcode [serve | --migrate
                 | invite create <editor|admin> [label]
                 | member add <iss> <sub> <editor|admin> [label]
                 | schema <schema.json>
                 | seed <entries.json>
                 | site <revalidate-url>   (secret from HEADCODE_REVALIDATE_SECRET or REVALIDATE_SECRET)]";

#[tokio::main]
async fn main() -> Result<()> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();

    if matches!(args.as_slice(), [] | ["serve"]) {
        mcp::init_tracing("headcode=info,warn");
    }

    let data_dir = PathBuf::from(env("MSTACK_DATA_DIR", "./data"));
    let Some(db) = db::open(MIGRATIONS).await? else {
        return Ok(());
    };

    match args.as_slice() {
        [] | ["serve"] => serve(db, data_dir).await,
        ["invite", "create", role] => create_invite(&db, role, "").await,
        ["invite", "create", role, label] => create_invite(&db, role, label).await,
        ["member", "add", iss, sub, role] => add_member(&db, iss, sub, role, "").await,
        ["member", "add", iss, sub, role, label] => add_member(&db, iss, sub, role, label).await,
        ["schema", file] => {
            let schema: Schema = serde_json::from_str(&std::fs::read_to_string(file)?)?;
            let schema = schema
                .compile()
                .map_err(|problems| anyhow!("the schema is invalid:\n{}", problems.join("\n")))?;
            let invalid = push_schema(&db, &schema, "cli").await?;
            println!("schema saved");
            for entry in invalid {
                println!(
                    "{} ({}) does not match: {}",
                    entry.slug,
                    entry.version,
                    entry.problems.join("; ")
                );
            }
            Ok(())
        }
        ["seed", file] => {
            let entries: Vec<Seed> = serde_json::from_str(&std::fs::read_to_string(file)?)?;
            let added = seed(&db, entries).await?;
            println!("{added} entries added to draft and live");
            Ok(())
        }
        ["site", url] => {
            let secret = std::env::var("HEADCODE_REVALIDATE_SECRET")
                .or_else(|_| std::env::var("REVALIDATE_SECRET"))
                .context("set HEADCODE_REVALIDATE_SECRET (same value as in the site's env)")?;
            sqlx::query(
                "UPDATE settings SET revalidate_url = $1, revalidate_secret = $2 WHERE id = 1",
            )
            .bind(*url)
            .bind(secret)
            .execute(&db)
            .await?;
            println!("site revalidation set to {url}");
            Ok(())
        }
        _ => bail!(USAGE),
    }
}

async fn serve(db: Db, data_dir: PathBuf) -> Result<()> {
    let base_url = env("HEADCODE_URL", &env("MSTACK_URL", "http://localhost:3080"))
        .trim_end_matches('/')
        .to_string();
    let issuers: Vec<String> = env(
        "AUTH_ISSUERS",
        &env("AUTH_ISSUER", "http://localhost:3081/api/auth"),
    )
    .split(',')
    .map(|s| s.trim().to_string())
    .filter(|s| !s.is_empty())
    .collect();
    let host = env("HOST", "127.0.0.1");
    let port = env("PORT", "3080");
    let skills_dir = env("MSTACK_SKILLS_DIR", "./skills");

    let catalog = skills::load(&skills_dir)?;
    if let Some(ref c) = catalog {
        tracing::info!(count = c.skills().len(), dir = %skills_dir, "loaded MCP skills");
    }

    let storage = LocalStorage::new(data_dir.join("media"))?;
    let http = mcp::http_client()?;

    // Zero-PII first-boot bootstrap: if no admin exists yet and no open admin invite
    // is waiting, mint one 24h one-time invite token and write it (0600) to
    // `<data_dir>/bootstrap-invite.txt` — never to stdout/OTLP logs.
    let bootstrap_file = data_dir.join("bootstrap-invite.txt");
    {
        let mut conn = db.begin().await?;
        members::lock_members(&mut conn).await?;
        if members::count_admins(&mut conn).await? > 0 {
            let _ = std::fs::remove_file(&bootstrap_file);
        } else {
            let open_admin = members::list_open_invites(&mut conn)
                .await?
                .into_iter()
                .any(|i| i.role == Role::Admin);
            if !open_admin {
                let (info, token) = members::create_invite(
                    &mut conn,
                    Role::Admin,
                    "Bootstrap admin",
                    24,
                    "bootstrap",
                )
                .await?;
                write_secret_file(&bootstrap_file, &token)?;
                tracing::info!(
                    invite_id = %info.id,
                    expires_at = %info.expires_at,
                    path = %bootstrap_file.display(),
                    "no admin configured; wrote one-time bootstrap admin invite file"
                );
            }
        }
        conn.commit().await?;
    }

    if let (Ok(url), Ok(secret)) = (
        std::env::var("MSTACK_EVENT_URL"),
        std::env::var("MSTACK_EVENT_SECRET"),
    ) && !url.is_empty()
    {
        events::spawn_worker(db.clone(), http.clone(), url, secret);
    }

    let mode = match env("MSTACK_SESSION_MODE", "stateless").as_str() {
        "stateful" => SessionMode::Stateful,
        _ => SessionMode::Stateless,
    };

    // Vite can finish its first watch build after the server starts.
    let assets = spa::router(env("MSTACK_WEB_DIR", "./web/dist"));
    let issuer = issuers.first().context("set AUTH_ISSUERS for the admin")?;
    let config = spa::SpaAuthConfig::from_issuer_entry(
        "Headcode CMS",
        &base_url,
        issuer,
        std::env::var("MSTACK_WEB_CLIENT_ID").ok(),
        http.clone(),
    );
    let site = site_url(&db, &base_url).await?;
    let web = spa::auth_router(config)
        .route("/", get(|| async { Redirect::temporary("/admin") }))
        .route(
            "/admin/config",
            get(move || async move { Json(serde_json::json!({ "site": site })) }),
        )
        .nest_service("/admin", assets);
    let auth = Auth::new("Headcode CMS", &base_url, issuers, http.clone());
    let cms = Cms {
        db,
        http,
        storage,
        base_url: base_url.clone(),
        data_dir,
        skills: catalog,
    };
    cms.clone().spawn_revalidation_worker();
    let app = router(cms, auth, mode)?.merge(web);

    tracing::info!("headcode on {base_url}, MCP at {base_url}/mcp");
    mcp::serve(&host, &port, app).await
}

// Only expose the public origin, never the hook path, query or secret.
async fn site_url(db: &Db, base_url: &str) -> Result<Option<String>> {
    let mut url = env("SITE_URL", "");
    if url.is_empty() {
        url = sqlx::query_scalar::<_, Option<String>>(
            "SELECT revalidate_url FROM settings WHERE id = 1",
        )
        .fetch_one(db)
        .await?
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| env("HEADCODE_REVALIDATE_URL", ""));
    }
    if url.is_empty() {
        // Never send a hosted tenant's preview token to a local development site.
        if !matches!(
            reqwest::Url::parse(base_url)?.host_str(),
            Some("localhost" | "127.0.0.1" | "[::1]")
        ) {
            return Ok(None);
        }
        url = "http://localhost:3082".into();
    }
    let site = reqwest::Url::parse(&url).context("invalid public SITE_URL")?;
    if !matches!(site.scheme(), "http" | "https") {
        bail!("SITE_URL must be an HTTP(S) URL");
    }
    Ok(Some(site.origin().ascii_serialization()))
}

fn write_secret_file(path: &std::path::Path, content: &str) -> Result<()> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let mut opts = std::fs::OpenOptions::new();
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        opts.mode(0o600);
    }
    use std::io::Write;
    let mut file = opts.create(true).write(true).truncate(true).open(path)?;
    writeln!(file, "{content}")?;
    Ok(())
}

fn parse_role(raw: &str) -> Result<Role> {
    Role::parse(raw).with_context(|| format!("unknown role \"{raw}\", use editor or admin"))
}

async fn create_invite(db: &Db, role: &str, label: &str) -> Result<()> {
    let role = parse_role(role)?;
    let mut conn = db.acquire().await?;
    let (info, token) = members::create_invite(&mut conn, role, label, 72, "cli").await?;
    println!("{token}");
    let cms = env("HEADCODE_URL", &env("MSTACK_URL", "http://localhost:3080"));
    eprintln!(
        "Invite ({}, expires {}): {}/admin?invite={token}",
        info.role.as_str(),
        info.expires_at,
        cms.trim_end_matches('/')
    );
    Ok(())
}

async fn add_member(db: &Db, iss: &str, sub: &str, role: &str, label: &str) -> Result<()> {
    let role = parse_role(role)?;
    let mut conn = db.acquire().await?;
    members::upsert_member(&mut conn, iss, sub, role, label, "cli").await?;
    println!("{sub} ({iss}) is now {}", role.as_str());
    Ok(())
}

#[derive(Deserialize)]
struct Seed {
    slug: String,
    sections: Vec<Section>,
}

async fn seed(db: &Db, mut entries: Vec<Seed>) -> Result<usize> {
    let mut conn = content_tx(db).await?;
    let schema = load_schema(&mut conn)
        .await
        .map_err(|e| anyhow!("{}", e.message))?;

    for entry in &mut entries {
        headcode::cms::schema::assign_ids(&mut entry.sections);
        let problems = schema.check(&entry.slug, &entry.sections);
        if !problems.is_empty() {
            bail!(
                "{} does not match the schema: {}",
                entry.slug,
                problems.join("; ")
            );
        }
    }

    let now = Utc::now().to_rfc3339();
    let mut added = 0;
    for entry in &entries {
        let inserted = sqlx::query(
            "INSERT INTO entries (version, slug, sections, updated_at, updated_by)
             SELECT v, $1, $2, $3, 'seed' FROM (VALUES ('draft'), ('live')) AS versions(v)
             WHERE NOT EXISTS (SELECT 1 FROM entries WHERE slug = $1)",
        )
        .bind(&entry.slug)
        .bind(serde_json::to_string(&entry.sections)?)
        .bind(&now)
        .execute(&mut *conn)
        .await?;
        added += usize::from(inserted.rows_affected() != 0);
    }
    conn.commit().await?;
    Ok(added)
}
