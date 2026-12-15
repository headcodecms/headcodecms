# base

The first Headcode site, ported from version 2 (`apps/local` at tag `2.1.0`). The public site and the draft preview run in Next.js. The Rust service hosts the editor.

- `headcode/sections.ts`: the sections, written with the Zod field helpers in `headcode/fields.ts`.
- `headcode/config.ts`: globals (single entries such as `home`) and collections (`blog`, `pages`) with their sections and default content (`headcode/defaults.ts`).
- `pnpm schema`: writes `headcode.schema.json` (for the MCP tool `schema_push`, or `headcode schema` locally) and `headcode.seed.json` (default entries for `headcode seed`).
- `app/(site)/_lib/headcode.ts`: reads live content from the single-tenant backend (`HEADCODE_URL`, default `http://localhost:3080`) with `'use cache'`, so live pages are prerendered (the build needs the backend) and stay cached until a publish expires the `headcode` tag.
- `/api/revalidate`: the backend calls it after publish and rollback, signed with `HEADCODE_REVALIDATE_SECRET` (`x-mstack-signature` / `x-mstack-timestamp`, HMAC-SHA256 over timestamp and body); it expires the `headcode` tag.
- `/preview/<token>/...`: the draft for everyone with the site's preview link (from the admin's Publish page), read per request, with a banner, `noindex` and `Referrer-Policy: same-origin`.
- `/admin` redirects to `<HEADCODE_URL>/admin`, including entry paths and invitations. The CMS handles OAuth, editing and uploads. Set `SITE_URL` on the CMS to the public site origin and configure the signed revalidation hook.
- When you change sections, run `pnpm schema` and push the generated schema to the CMS. The editor reads field order, controls and templates from `schema_get`.

```bash
pnpm dev        # http://localhost:3082
```
