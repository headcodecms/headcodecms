---
name: editorial
description: How to read the schema, edit entries safely in draft or live, manage media, and share preview links in Headcode CMS.
---

# Editorial Workflow

1. Call `schema_get` first to learn the site's globals (e.g. `home`), collections (e.g. `blog/<name>`), and each section's JSON Schema.
2. Call `entries_list` (`version: "draft"` or `"live"`) and `entry_get` to inspect current sections.
3. Preserve existing section `id`s when updating sections; omit `id` only for new sections.
4. Always write to `version: "draft"` unless the user explicitly asks to edit `live`. If you edit `live` directly, ask whether to apply the same change to `draft`.
5. For images, call `media_list` and copy `{ src, alt, width, height, blurDataURL }` into the image field.
6. Call `preview_link` to get the draft preview token (`/preview/<token>/<path>`).
