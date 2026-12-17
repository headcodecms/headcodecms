# Headcode CMS

Headcode CMS serves one site per backend. People and agents share the same drafts, media and publishing tools.

- **The site owns the content model.** Next.js defines sections and renders pages. A signed hook refreshes the cache after publishing.
- **The CMS owns the content.** One Rust service hosts MCP and the editor. It stores entries in Turso and media on the same volume. Each site enforces its own membership.

[Website and docs](https://headcodecms.com) · [mstack](https://github.com/markustripp/mstack) · [mstack Hub](https://github.com/markustripp/mstack-hub)

Version 4 is on `main`. Earlier releases are on [v3](https://github.com/headcodecms/headcodecms/tree/v3) and [v2](https://github.com/headcodecms/headcodecms/tree/v2).

## Architecture

| Component | What it is |
| --- | --- |
| [`apps/backend`](apps/backend) | Rust MCP server with Axum, `rmcp 3.11.0`, embedded `turso 0.9.0-pre.6`, local media storage and a transactional event outbox. |
| [`apps/backend/web`](apps/backend/web) | The existing React and shadcn/ui editor, built with Vite and served by Rust at `/admin` in the same container. Content, Images, Publish and Team use the signed-in member's MCP tools. |
| [`apps/base`](apps/base) and [`apps/www`](apps/www) | Next.js sites own the Zod definitions, components, live rendering, draft preview, image optimization and cache invalidation. Old `/admin` links redirect to the CMS with their path and query intact. |
| Auth (`mstack/services/auth`) | Shared Better Auth service, once per cluster or through `compose.yaml --profile with-auth`. |

## Who can edit

Auth handles sign-in. Each CMS checks its own membership list using the verified token issuer and subject (`iss`, `sub`). A Hub role alone does not grant CMS access. Use `invite_create` and `invite_redeem` for one-time invitations. With the CMS stopped, an operator can also run `headcode member add <iss> <sub> admin` against the instance's data directory after verifying both identifiers.

## Upgrading an existing site

1. Deploy the CMS image first. Its build bundles the editor. Set `HEADCODE_URL` to the public CMS origin and `SITE_URL` to the public website origin. If omitted, the website origin is inferred from the configured revalidation hook at startup.
2. Allow `<HEADCODE_URL>/mcp` on the auth service. The browser uses the first entry in `AUTH_ISSUERS`. The mstack PKCE client registers automatically. For a pre-registered public client, set `MSTACK_WEB_CLIENT_ID` with callback `<HEADCODE_URL>/auth/callback`. Use the default stateless MCP transport. The old Next.js OAuth client used a different callback.
3. Run `pnpm schema` in each site and push its `headcode.schema.json` to the matching CMS with `schema_push`. This supplies ordered fields and new-entry templates for the shared editor. Existing entries stay intact. Skip seeding on upgrades.
4. Check sign-in, a draft preview and the signed cache hook. Deploy the Next.js site with `HEADCODE_URL` and `HEADCODE_REVALIDATE_SECRET`. Existing bookmarks and invite links keep working. Users sign in on the CMS origin on their first visit.

The Vite client calls `/mcp` and `/media` on its own origin. It uses a short-lived access token in memory and the mstack HttpOnly refresh cookie. The browser computes image dimensions and a ThumbHash, then uploads the original file. Rust checks membership and file signatures before storing it.

## Run it locally

```bash
pnpm install
pnpm --dir apps/backend/web build
```

Start the shared mstack auth service separately on `http://localhost:3081` with `http://localhost:3080/mcp` in `MCP_RESOURCES`. The Rust service reads `web/dist` by default.

For a new local installation, initialize the database before starting the service. Run these commands from the repository root.

```bash
pnpm --dir apps/base schema                 # writes headcode.schema.json and headcode.seed.json
cd apps/backend
cargo run -- schema ../base/headcode.schema.json
cargo run -- seed ../base/headcode.seed.json
cargo run -- invite create admin "Owner"    # open http://localhost:3080/admin?invite=<token>
```

Continue from `apps/backend` to configure the signed cache hook. Generate the secret once for a fresh site.

```bash
echo "HEADCODE_REVALIDATE_SECRET=$(openssl rand -hex 32)" >> ../base/.env.local
HEADCODE_REVALIDATE_SECRET="$(grep ^HEADCODE_REVALIDATE_SECRET= ../base/.env.local | cut -d= -f2)" \
  cargo run -- site http://localhost:3082/api/revalidate
cd ../..
pnpm dev  # CMS :3080, editor watch build, base :3082, www :3083
```

Publishing, rolling back, updating live content and deleting live content trigger a signed site refresh. A failed refresh remains pending in Turso across restarts. The worker retries every 30 seconds. Each site has one cache tag, so a newer change replaces the pending refresh. General event subscribers use a separate delivery queue. Draft-only edits leave the live cache alone.

Keep snapshots in a separate directory per instance. Back up the media directory alongside the database. Test a restore into an empty data directory before replacing a running instance.

## Check an installation

Run `node apps/backend/scripts/smoke.mjs https://cms.example.com/mcp` from the repository root with your CMS endpoint. Remote checks are read-only. The localhost test changes content and memberships. Use a disposable database, a fresh `SMOKE_ADMIN_INVITE` and a private development Auth log via `SMOKE_AUTH_LOG`.

## Deploy (Uncloud + Vercel)

See [`skills/headcode-init/SKILL.md`](skills/headcode-init/SKILL.md) and [`compose.yaml`](compose.yaml).

## Ecosystem

- **[headcodecms.com](https://headcodecms.com)** · Documentation, features, and live demo
- **[mstack.mext.at](https://mstack.mext.at)** · Overview of the `mstack` & `mstack-hub` architecture
- **[`markustripp/mstack`](https://github.com/markustripp/mstack)** · Core Rust MCP stack
- **[`markustripp/mstack-hub`](https://github.com/markustripp/mstack-hub)** · Internal MCP App Store
- **[mext.at](https://mext.at)** · Articles and notes by Markus Tripp

## License

MIT
