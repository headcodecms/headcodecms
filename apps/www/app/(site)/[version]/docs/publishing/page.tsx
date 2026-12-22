import type { Metadata } from "next"
import { DocsPage, Note } from "@/components/docs/docs-page"

export const metadata: Metadata = {
  title: "Draft and publish · Headcode CMS",
  description:
    "How changes move from draft to live, with rotatable preview links, snapshots, rollback, and signed Next.js revalidation.",
}

export default function Page() {
  return (
    <DocsPage
      href="/docs/publishing"
      title={
        <>
          Draft <em>and</em> publish
        </>
      }
      lead="People and agents edit the same draft. Check it with a rotatable preview link, then publish atomically without redeploying your site."
    >
      <h2>Where to edit, preview and publish</h2>
      <ul>
        <li>
          <code>mywebsite.com</code> is always the cached live site.
        </li>
        <li>
          <code>cms.mywebsite.com/admin</code> opens the draft editor. <code>mywebsite.com/admin</code> redirects there.
        </li>
        <li>
          <code>mywebsite.com/preview/&lt;token&gt;/…</code> renders the draft on your real Next.js site (
          <code>noindex</code>).
        </li>
      </ul>
      <p>There is no separate staging subdomain. You always know whether you are looking at draft or live.</p>

      <h2>The workflow</h2>
      <ol>
        <li>Edit entries in <code>/admin</code> or let your connected MCP client draft changes via <code>entry_update</code>.</li>
        <li>Open the preview link from the Publish tab (or ask your agent for <code>preview_link</code>).</li>
        <li>Review the exact list of changed entries (<code>changes_list</code>) and click <strong>Publish</strong>.</li>
        <li>
          The backend validates every draft entry against your JSON Schema, atomically promotes draft to live inside
          PostgreSQL, and enqueues a <code>headcode.published</code> event in its Pub/Sub outbox.
        </li>
        <li>
          The outbox worker sends an HMAC-SHA256-signed <code>POST</code> (<code>x-mstack-signature</code> and{" "}
          <code>x-mstack-timestamp</code>) to <code>/api/revalidate</code>, refreshing Next.js <code>&apos;use cache&apos;</code>{" "}
          within seconds.
        </li>
      </ol>

      <h2>Share and rotate the preview link</h2>
      <p>
        Anyone with the preview URL can review the draft without creating an account. Tokens do not expire automatically
        because stakeholders bookmark them. If a link leaks, rotate it once in <code>/admin</code> or via{" "}
        <code>preview_rotate</code> and the old URL stops working immediately.
      </p>

      <h2>Snapshots and rollback</h2>
      <p>
        Every publish stores the previous live state as a versioned snapshot (the ten latest are retained). Rolling back
        restores a snapshot without wiping your current draft, and creates a new snapshot so even a rollback is undoable.
      </p>

      <h2>Discard the draft</h2>
      <p>
        Want to throw away unfinished edits? Run <code>draft_reset</code> (or click Reset in <code>/admin</code>). Live
        content is untouched.
      </p>

      <Note title="When your schema evolves">
        Pushing a new schema always succeeds and lists any entries that need updating. Invalid fields fall back safely to
        their defaults on read, while publish waits until every draft entry validates cleanly.
      </Note>
    </DocsPage>
  )
}
