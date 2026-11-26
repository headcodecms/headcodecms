---
name: publish
description: How to review pending draft changes, warn about live_newer conflicts, publish draft to live, and roll back via snapshots.
---

# Publish & Rollback Workflow

1. Always call `changes_list` before calling `publish`.
2. If any entry has `status: "live_newer"`, warn the user explicitly before publishing — `publish` replaces all of `live` with `draft` and would overwrite those live edits.
3. Call `publish`. Headcode validates every draft entry against the schema, snapshots the previous `live` state (retaining the 10 latest), replaces `live`, emits a signed `headcode.published` event, and refreshes the site cache.
4. To undo a publish, call `snapshots_list` and then `rollback` with the chosen snapshot `id`. Rollback saves the current `live` state as a new snapshot too, so rollbacks are reversible.
5. To throw away unpublished work, call `draft_reset` (replaces `draft` with `live`).
