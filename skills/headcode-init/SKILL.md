---
name: headcode-init
description: Initialize and deploy a single-tenant Headcode CMS v4 backend on Uncloud (reusing an existing mstack-auth service if present, or deploying auth automatically for single-site users).
---

# Headcode CMS v4 Init & Deploy

## 1. Check for an existing Auth server on the cluster

Run `uc ls` on the target Uncloud cluster:

- **No `auth` service running (single-CMS user):** Deploy both `auth` and `headcode` using `compose.yaml` (`--profile with-auth`), set `AUTH_URL=https://auth.<domain>`, and point `AUTH_ISSUERS=https://auth.<domain>/api/auth`.
- **`auth` service already running (multi-site / agency setup):** Do **not** deploy a second auth service. Reuse the existing `AUTH_ISSUERS` URL and deploy only the `headcode` service.

## 2. Configure site & revalidation

- Generate a random `HEADCODE_REVALIDATE_SECRET` and set it on both the `headcode` container and the Next.js site on Vercel.
- Set `SITE_URL=https://<site-domain>` on the CMS for preview and live links.
- Use the default stateless MCP transport. The CMS registers its web client automatically with the first issuer. A fixed `MSTACK_WEB_CLIENT_ID` must have `https://<cms-domain>/auth/callback` registered.
- Set `HEADCODE_REVALIDATE_URL=https://<site-domain>/api/revalidate`.
- Set `HEADCODE_URL=https://<cms-domain>` on both the container and Vercel (so `next/image` `remotePatterns` allows Vercel Image Optimization from `/media/**`).

## 3. Bootstrap the first admin (zero-PII)

On first start with zero admins, `headcode serve` writes a one-time 24-hour admin invite token (`0600`) to `/data/bootstrap-invite.txt` (never to stdout/logs) and deletes it automatically once redeemed:

```bash
uc exec headcode cat /data/bootstrap-invite.txt
```

(Or offline before starting the server: `headcode invite create admin "Owner"`.)

Open `https://<cms-domain>/admin?invite=<token>` while signed in (or pass the token to MCP `invite_redeem`).

## 4. Push schema & seed

For an upgrade, deploy the CMS first. Regenerate and push the matching site schema with `schema_push` to supply the editor with field order and entry templates. Check `/admin` and signed cache revalidation before deploying the site. Seed only a fresh database.

```bash
pnpm --dir apps/base schema
headcode schema apps/base/headcode.schema.json
headcode seed apps/base/headcode.seed.json
```

## 5. Verify

Run `node apps/backend/scripts/smoke.mjs https://<cms-domain>/mcp` and confirm all checks pass.
