use std::path::PathBuf;

use anyhow::{Context, Result, anyhow, bail};
use axum::{Json, response::Redirect, routing::get};
use chrono::Utc;
use headcode::{
    MIGRATIONS,
    cms::{
        Cms, load_schema, push_schema,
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

const USAGE: &str = "usage: headcode [serve | migrate
                 | invite create <editor|admin> [label]
                 | member add <iss> <sub> <editor|admin> [label]
                 | schema <schema.json>
                 | seed <entries.json>
                 | site <revalidate-url>   (secret from HEADCODE_REVALIDATE_SECRET or REVALIDATE_SECRET)
                 | backup <dest.db>]";

#[tokio::main]
async fn main() -> Result<()> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();

    if matches!(args.as_slice(), [] | ["serve"]) {
        mcp::init_tracing("headcode=info,warn");
    }

    let data_dir = PathBuf::from(env("MSTACK_DATA_DIR", "./data"));
    let db = Db::open(&data_dir.join("headcode.db").to_string_lossy()).await?;
    db.migrate(MIGRATIONS).await?;

    match args.as_slice() {
        [] | ["serve"] => serve(db, data_dir).await,
        ["migrate"] => Ok(()),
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
            let conn = db.connect()?;
            conn.execute(
                "UPDATE settings SET revalidate_url = ?1, revalidate_secret = ?2 WHERE id = 1",
                (*url, secret.as_str()),
            )
            .await?;
            println!("site revalidation set to {url}");
            Ok(())
        }
        ["backup", dest] => {
            let bytes = db.backup_to(std::path::Path::new(dest)).await?;
            println!("backup written to {dest} ({bytes} bytes)");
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
        let conn = db.connect()?;
        if members::count_admins(&conn).await? > 0 {
            let _ = std::fs::remove_file(&bootstrap_file);
        } else {
            let open_admin = members::list_open_invites(&conn)
                .await?
                .into_iter()
                .any(|i| i.role == Role::Admin);
            if !open_admin {
                let (info, token) =
                    members::create_invite(&conn, Role::Admin, "Bootstrap admin", 24, "bootstrap")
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
    }

    if let (Ok(url), Ok(secret)) = (
        std::env::var("MSTACK_EVENT_URL"),
        std::env::var("MSTACK_EVENT_SECRET"),
    ) && !url.is_empty()
    {
        events::spawn_worker(db.clone(), http.clone(), url, secret);
    }

    if let Some(backup_cfg) = db::BackupConfig::from_env(data_dir.join("backups"), "headcode") {
        db.spawn_backup_worker(backup_cfg);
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
        let mut rows = db
            .connect()?
            .query("SELECT revalidate_url FROM settings WHERE id = 1", ())
            .await?;
        url = match rows.next().await? {
            Some(row) => row.get::<Option<String>>(0)?,
            None => None,
        }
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
    std::fs::write(path, format!("{content}\n"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o600))?;
    }
    Ok(())
}

fn parse_role(raw: &str) -> Result<Role> {
    Role::parse(raw).with_context(|| format!("unknown role \"{raw}\", use editor or admin"))
}

async fn create_invite(db: &Db, role: &str, label: &str) -> Result<()> {
    let role = parse_role(role)?;
    let conn = db.connect()?;
    let (info, token) = members::create_invite(&conn, role, label, 72, "cli").await?;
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
    let conn = db.connect()?;
    members::upsert_member(&conn, iss, sub, role, label, "cli").await?;
    println!("{sub} ({iss}) is now {}", role.as_str());
    Ok(())
}

#[derive(Deserialize)]
struct Seed {
    slug: String,
    sections: Vec<Section>,
}

async fn seed(db: &Db, mut entries: Vec<Seed>) -> Result<usize> {
    let conn = db.connect()?;
    let schema = load_schema(&conn)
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
    db::transaction(&conn, anyhow::Error::from, || async {
        let mut added = 0;
        for entry in &entries {
            let mut rows = conn
                .query(
                    "SELECT 1 FROM entries WHERE slug = ?1 LIMIT 1",
                    [entry.slug.as_str()],
                )
                .await?;
            let exists = rows.next().await?.is_some();
            drop(rows);
            if exists {
                continue;
            }
            let sections_str = serde_json::to_string(&entry.sections)?;
            for version in ["draft", "live"] {
                conn.execute(
                    "INSERT INTO entries (version, slug, sections, updated_at, updated_by) \
                     VALUES (?1, ?2, ?3, ?4, 'seed')",
                    (
                        version,
                        entry.slug.as_str(),
                        sections_str.as_str(),
                        now.as_str(),
                    ),
                )
                .await?;
            }
            added += 1;
        }
        Ok(added)
    })
    .await
}
