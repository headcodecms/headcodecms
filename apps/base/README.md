# Headcode base site

This Next.js app renders the published site and draft previews. The Rust CMS hosts the editor and stores content and media. Follow the [local setup](../../README.md#run-it-locally) to initialize Auth, the CMS and the site.

## Development

- Run `pnpm dev` here to start just the site on [localhost:3082](http://localhost:3082). Set `HEADCODE_URL` to the CMS origin. It defaults to `http://localhost:3080`. The build needs a running CMS to prerender live pages.
- Define sections in [sections.ts](headcode/sections.ts) using [fields.ts](headcode/fields.ts). [config.ts](headcode/config.ts) groups sections into single entries and collections. [defaults.ts](headcode/defaults.ts) supplies initial content.
- Run `pnpm schema` after changing the content model. Send `headcode.schema.json` to the CMS with `schema_push` or use the local `headcode schema` command. Use `headcode.seed.json` only for a new site.

## Editing and publishing

- `/admin` redirects to the CMS and preserves entry paths and invitation parameters. Set `SITE_URL` on the CMS to the public site origin.
- `/preview/<token>/...` reads drafts on each request. Anyone with the link can see the draft. Keep preview links private.
- [Live reads](app/(site)/_lib/headcode.ts) use `use cache` and the `headcode` tag. Configure the CMS to call [`/api/revalidate`](app/api/revalidate/route.ts) after publishing, rollback or other live changes. Both sides need the same `HEADCODE_REVALIDATE_SECRET`.
- The hook checks `x-mstack-timestamp` in Unix seconds and `x-mstack-signature` as `sha256=<hex>` using HMAC-SHA256 over `<timestamp>.<raw body>`. A missing secret, invalid signature or clock difference over five minutes returns HTTP 401. A valid request expires the cache tag and returns HTTP 204.
