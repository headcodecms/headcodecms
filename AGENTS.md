# Headcode CMS monorepo – Agent Guide

Version 4 (built on `markustripp/mstack`, single-tenant) is the current release on `main`. Version 3 is on the `v3` branch; Version 2 is on the `v2` branch (`2.1.0` tag).

- `apps/backend`: Single-tenant Rust crate `headcode` on `mstack` (`axum`, `rmcp 3.11` with `skills-fs`, `sqlx 0.9` on PostgreSQL 19 with dedicated app schema and role via `DATABASE_URL`, multi-issuer JWKS `sub`-only auth, zero-PII one-time invite membership, local `/data` media storage, transactional Pub/Sub outbox). Runs locally or in a container on Uncloud/Hetzner ARM64.
- Auth: Shared Better Auth OAuth 2.1 + Agent Auth service from `mstack/services/auth` (deployed once per cluster, or automatically alongside `headcode` via `compose.yaml --profile with-auth` for single-CMS setups).
- Site apps (`base`, then `www`, `blog`, `docs`, `shopify`) are plain Next.js apps deployed on Vercel. Sections are Zod schemas (`headcode/sections.ts`, field helpers in `headcode/fields.ts`); `pnpm schema` turns them into JSON Schema. Sites read live content from `/live` with `'use cache'`, drafts from `/draft` (with `x-headcode-preview`), and images from `/media/<file>` via Vercel Image Optimization (`remotePatterns`).

## Rules

- Prefer the simplest solution; avoid complexity.
- Each app keeps its own `package.json`, lockfile and `pnpm-workspace.yaml`, so it can be copied out.
- Zero PII in the CMS backend: identify callers strictly by `(iss, sub)` from verified JWTs and manage access via hashed one-time invite tokens (`invite_create` / `invite_redeem`).
- Workflow boundary: deterministic, service-local jobs belong inside the MCP service as MCP Tasks (backed by PostgreSQL); cross-service or LLM-driven workflows belong in the calling agent/orchestrator.
- `node apps/backend/scripts/smoke.mjs [mcp-url]` must pass locally and after each deploy.
- The root only holds Turborepo, the workspace list, `compose.yaml`, `skills/`, and docs.

## Rust (`apps/backend`)

- Plain functions and structs. Add a trait or generic only when a second implementation exists.
- Keep `src/kit/*` aligned with `markustripp/mstack` (`mstack.json`).
- `anyhow` for errors; a custom error type only where the caller must tell cases apart.
- SQL lives inline next to its use, no repository layer. Use SQLx transactions (`content_tx(&db)` / `db.begin()`) for multi-statement writes.
- No `unwrap()` or `expect()` on the request path.
- Before a commit: `cargo fmt`, `cargo clippy --all-targets -- -D warnings`, `TEST_DATABASE_URL=<disposable-pg-url> cargo test`, `pnpm lint`, `pnpm typecheck`.

## Commands

```bash
pnpm install
pnpm dev                 # backend :3080 (PostgreSQL via DATABASE_URL), base :3082
pnpm lint && pnpm typecheck && pnpm test
```
