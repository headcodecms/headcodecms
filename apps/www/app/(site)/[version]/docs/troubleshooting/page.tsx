import type { Metadata } from "next"
import Link from "next/link"
import { DocsPage } from "@/components/docs/docs-page"
import { readmeUrl } from "@/lib/docs"

export const metadata: Metadata = {
  title: "Troubleshooting · Headcode CMS",
  description: "Common issues in Headcode CMS and how to resolve them quickly.",
}

export default function Page() {
  return (
    <DocsPage
      href="/docs/troubleshooting"
      title={
        <>
          Something went <em>wrong</em>?
        </>
      }
      lead="The most common issues in Headcode CMS, and the quickest way to fix them. When in doubt, paste the error into your coding agent."
    >
      <h3>I can sign in, but I can&apos;t edit anything.</h3>
      <p>
        Your <code>(iss, sub)</code> identity does not have an editor or admin role on this backend yet. Redeem a
        one-time invite link at <code>/admin?invite=&lt;token&gt;</code> or via MCP <code>invite_redeem</code>. See{" "}
        <Link href="/docs/editors">Editors and roles</Link>.
      </p>

      <h3>My change is not on the live site.</h3>
      <p>
        Edits always land in the draft first. Review them via your preview link and click <strong>Publish</strong> in{" "}
        <code>/admin</code> (or call MCP <code>publish</code>). See{" "}
        <Link href="/docs/publishing">Draft and publish</Link>.
      </p>

      <h3>I published, but Next.js still shows old content.</h3>
      <p>
        The backend signs revalidation webhooks with <code>x-mstack-signature</code> and{" "}
        <code>x-mstack-timestamp</code>. Confirm that <code>HEADCODE_REVALIDATE_SECRET</code> matches on both your
        Uncloud container and Vercel, and that <code>HEADCODE_REVALIDATE_URL</code> points to{" "}
        <code>https://&lt;your-site&gt;/api/revalidate</code>.
      </p>

      <h3>Images don&apos;t load through Next.js Image Optimization.</h3>
      <p>
        Make sure <code>HEADCODE_URL</code> is set on Vercel so <code>next.config.ts</code> adds{" "}
        <code>/media/**</code> from your backend to <code>images.remotePatterns</code>.
      </p>

      <h3>Publish is refused because of a schema error.</h3>
      <p>
        You added or changed fields in <code>headcode/sections.ts</code> and pushed a new schema. The error lists every
        draft entry that does not match yet. Update and save those entries in <code>/admin</code> or ask your MCP agent
        to migrate them.
      </p>

      <h3>My AI client cannot connect to MCP.</h3>
      <p>
        The single-tenant MCP endpoint is <code>https://&lt;your-backend&gt;/mcp</code> (no <code>/p/&lt;project&gt;</code>{" "}
        segment). Run <code>node apps/backend/scripts/smoke.mjs https://&lt;your-backend&gt;/mcp</code> to verify OAuth
        2.1 metadata, dynamic client registration, and tool discovery.
      </p>

      <h3>Something else</h3>
      <p>
        Check the{" "}
        <a href={readmeUrl} target="_blank" rel="noopener noreferrer">
          README on GitHub
        </a>{" "}
        or let your coding agent inspect container logs with <code>uc logs headcode</code>.
      </p>
    </DocsPage>
  )
}
