import type { Metadata } from "next"
import Link from "next/link"
import { Code } from "@/components/docs/code"
import { Command } from "@/components/docs/command"
import { DocsPage, Note } from "@/components/docs/docs-page"
import { mstackRepoUrl, readmeUrl } from "@/lib/docs"

export const metadata: Metadata = {
  title: "Uncloud & Vercel · Headcode CMS",
  description:
    "Deploy the single-tenant Headcode Rust backend on an ARM64 server with Uncloud and the Next.js site on Vercel.",
}

const prompt = `Use skills/headcode-init/SKILL.md from github.com/headcodecms/headcodecms.
Deploy the Rust backend to my Uncloud cluster at cms.mywebsite.com (reuse existing auth service if present,
otherwise deploy auth at auth.mywebsite.com), deploy apps/base to Vercel at mywebsite.com,
configure SITE_URL and signed revalidation, push the schema, and run smoke.mjs.
Only seed a new, empty site.`

export default function Page() {
  return (
    <DocsPage
      href="/docs/install/vercel"
      title={
        <>
          Uncloud <em>&amp;</em> Vercel
        </>
      }
      lead="Our recommended production split: your single-tenant Rust backend and PostgreSQL on a small ARM64 server with Uncloud, and your cached Next.js frontend globally on Vercel."
    >
      <h2>What runs where</h2>
      <ul>
        <li>
          <strong>Backend on Uncloud (<code>cms.mywebsite.com</code>)</strong>: one Rust container with a
          PostgreSQL connection and a persistent volume for <code>/data/media</code>. Uncloud handles HTTPS
          and private networking.
        </li>
        <li>
          <strong>Shared Auth (<code>auth.mywebsite.com</code>)</strong>: Better Auth OAuth 2.1 (from{" "}
          <a href={mstackRepoUrl} target="_blank" rel="noopener noreferrer">
            mstack
          </a>
          ). Deployed once per cluster and shared across all your sites — or bundled via{" "}
          <code>--profile with-auth</code> if this is your first site.
        </li>
        <li>
          <strong>Site on Vercel (<code>mywebsite.com</code>)</strong>: plain Next.js reading live entries from{" "}
          <code>/live</code> with <code>&apos;use cache&apos;</code>, optimizing originals from <code>/media/**</code>{" "}
          via Vercel Image Optimization, and refreshing on signed webhooks.
        </li>
      </ul>

      <h2>1. Install the CLIs once</h2>
      <Command
        tabs={[
          { label: "Uncloud & Vercel", code: "brew install psviderski/tap/uncloud && npm install -g vercel && vercel login" },
          { label: "Hetzner (optional)", code: "brew install hcloud" },
        ]}
      />

      <h2>2. Hand the skill to your coding agent</h2>
      <p>Replace the domains with yours. Keep tokens in 1Password rather than shell config.</p>
      <Code filename="Prompt" language="text" code={prompt} />

      <h2>3. What the agent executes</h2>
      <ol>
        <li>
          Runs <code>uc ls</code> to detect whether an <code>auth</code> service already exists on the cluster
        </li>
        <li>
          Configures PostgreSQL for the CMS and, for new installations, Auth. Runs each migration with
          the corresponding deployment role.
        </li>
        <li>
          Deploys <code>headcode</code> (and <code>auth</code> if needed) via <code>uc deploy -f compose.yaml</code>
        </li>
        <li>
          Generates a shared <code>HEADCODE_REVALIDATE_SECRET</code> and sets <code>HEADCODE_URL</code> on both Uncloud
          and Vercel
        </li>
        <li>
          On a new installation, reads the one-time bootstrap invite from <code>/data/bootstrap-invite.txt</code> (never logged to stdout)
        </li>
        <li>Sets <code>SITE_URL</code> on the CMS and pushes the generated schema. Only new sites need seed content.</li>
        <li>
          Configures PostgreSQL for the CMS and, for new installations, Auth. Runs each migration with
          the corresponding deployment role.
        </li>
        <li>
          Deploys <code>apps/base</code> to Vercel and runs <code>node apps/backend/scripts/smoke.mjs</code> against{" "}
          <code>/mcp</code>
        </li>
      </ol>

      <Note title="Keep database access on the backend">
        Use a separate PostgreSQL schema and login for each site. Next.js only needs the CMS URL and the shared
        revalidation secret. Keep <code>DATABASE_URL</code> off the frontend.
      </Note>

      <h2>Done</h2>
      <ul>
        <li>
          <code>mywebsite.com</code> serves the live site and draft previews.
        </li>
        <li>
          <code>cms.mywebsite.com/admin</code> opens the editor. Existing links under <code>mywebsite.com/admin</code> redirect here.
        </li>
        <li>
          <code>cms.mywebsite.com/mcp</code>: Streamable HTTP MCP endpoint for{" "}
          <Link href="/docs/connect">connecting your AI</Link>
        </li>
      </ul>
      <p>
        Full environment variables and compose options live in the{" "}
        <a href={readmeUrl} target="_blank" rel="noopener noreferrer">
          README
        </a>
        .
      </p>
    </DocsPage>
  )
}
