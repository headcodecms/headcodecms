# Headcode CMS

Turn a vibe-coded website into a real CMS: agents edit content through MCP, people use a simple admin UI, and changes go through draft and publish. A text change is no longer a deployment.

> Website & docs: **[headcodecms.com](https://headcodecms.com)** · Built on **[mstack](https://mstack.mext.at)** ([`markustripp/mstack`](https://github.com/markustripp/mstack)) & **[`mstack-hub`](https://github.com/markustripp/mstack-hub)**

**Version 4 (single-tenant on [`mstack`](https://github.com/markustripp/mstack)) is the current release on `main`.** Version 3 is on [`v3`](https://github.com/headcodecms/headcodecms/tree/v3); version 2 is on [`v2`](https://github.com/headcodecms/headcodecms/tree/v2) / the [`2.1.0`](https://github.com/headcodecms/headcodecms/tree/2.1.0) tag.

## Architecture

| Component | What it is |
| --- | --- |
| [`apps/backend`](apps/backend) | Single-tenant Rust MCP server on `mstack` (`axum`, `rmcp 3.11` with `skills-fs`, embedded `turso 0.9`, multi-issuer JWKS `sub`-only auth, zero-PII `mstack::audit` tool logs, strict Clippy guardrails, zero-PII one-time invites, local-volume `/media`, signed Pub/Sub outbox) |
| [`apps/base`](apps/base) | Plain Next.js public SEO site + `/admin` UI (Content, Images, Publish, Team & Invites), deployable on Vercel or self-hosted with Image Optimization pointing to `/media/**` |
| Auth (`mstack/services/auth`) | Shared Better Auth OAuth 2.1 + Agent Auth service (with embedded Vite + `shadcn/ui` UI) — deployed once per cluster (or automatically via `compose.yaml --profile with-auth` for single-CMS setups) |

## Run it locally

```bash
pnpm install
pnpm dev                                    # backend :3080 (embedded Turso), base :3082
```

Bootstrap schema, seed entries, and the first admin invite (zero-PII):

```bash
pnpm --dir apps/base schema                 # writes headcode.schema.json and headcode.seed.json
cd apps/backend
cargo run -- schema ../base/headcode.schema.json
cargo run -- seed ../base/headcode.seed.json
cargo run -- invite create admin "Owner"    # open http://localhost:3082/admin?invite=<token>
```

Configure signed cache revalidation (`x-mstack-signature` / `x-mstack-timestamp`):

```bash
echo "HEADCODE_REVALIDATE_SECRET=$(openssl rand -hex 32)" >> apps/base/.env.local
cd apps/backend
HEADCODE_REVALIDATE_SECRET="$(grep ^HEADCODE_REVALIDATE_SECRET= ../base/.env.local | cut -d= -f2)" \
  cargo run -- site http://localhost:3082/api/revalidate
```

## Deploy (Uncloud + Vercel)

See [`skills/headcode-init/SKILL.md`](skills/headcode-init/SKILL.md) and [`compose.yaml`](compose.yaml).

## Ecosystem

- **[headcodecms.com](https://headcodecms.com)** — Documentation, features, and live demo
- **[mstack.mext.at](https://mstack.mext.at)** — Overview of the `mstack` & `mstack-hub` architecture
- **[`markustripp/mstack`](https://github.com/markustripp/mstack)** — Core Rust MCP stack
- **[`markustripp/mstack-hub`](https://github.com/markustripp/mstack-hub)** — Internal MCP App Store
- **[mext.at](https://mext.at)** — Articles and notes by Markus Tripp

## License

MIT
