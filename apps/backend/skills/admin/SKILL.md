---
name: admin
description: How to manage zero-PII members with one-time invite tokens, push schemas, and trigger online Turso backups.
---

# Admin Workflow

- **Schema:** Run `pnpm schema` in the site app, then call `schema_push` (admins only). Existing invalid entries are reported in the response and must be fixed before the next `publish`.
- **Zero-PII Members:** Headcode never stores email addresses. To add a teammate:
  1. Call `invite_create` with `role: "editor"` or `"admin"` and an optional `label`.
  2. Share the returned one-time token as `<cms-origin>/admin?invite=<token>` (or have their agent call `invite_redeem`).
  3. Use `members_list`, `member_role`, `member_revoke`, and `invite_revoke` to manage access. The last admin cannot be demoted or removed.
- **Backups:** Call `backup_snapshot` to write a consistent point-in-time Turso snapshot via `VACUUM INTO`.
