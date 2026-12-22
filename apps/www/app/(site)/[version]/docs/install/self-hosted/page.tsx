import type { Metadata } from "next"
import Link from "next/link"
import { Code } from "@/components/docs/code"
import { Command } from "@/components/docs/command"
import { DocsPage, Note } from "@/components/docs/docs-page"
import { mstackRepoUrl, readmeUrl } from "@/lib/docs"

export const metadata: Metadata = {
  title: "Self-hosted · Headcode CMS",
  description:
    "Run Headcode CMS entirely on your own server with Docker Compose or Uncloud — Rust binary, PostgreSQL, bundled Better Auth, and Next.js.",
}

const prompt = `Deploy Headcode CMS completely self-hosted on my ARM64 server using github.com/headcodecms/headcodecms
and the mstack skills in github.com/markustripp/mstack.
Use Uncloud with bundled auth, configure PostgreSQL and media backups, and run smoke.mjs.`

export default function Page() {
  return (
    <DocsPage
      href="/docs/install/self-hosted"
      title={
        <>
          Your <em>own</em> server
        </>
      }
      lead="Run the Rust backend, PostgreSQL, Better Auth and Next.js on your own Linux server."
    >
      <h2>What runs</h2>
      <ul>
        <li>
          <strong>Backend</strong>: one Rust process per site with its own PostgreSQL schema and a persistent{" "}
          <code>/data</code> volume for uploaded media
        </li>
        <li>
          <strong>Auth</strong>: Better Auth on Node.js with its own PostgreSQL credentials (shared across all your services, or
          started alongside Headcode via <code>--profile with-auth</code>)
        </li>
        <li>
          <strong>Site</strong>: Next.js in standalone mode, or hosted on Vercel if you want edge caching
        </li>
      </ul>

      <h2>Quick start with Docker Compose or Uncloud</h2>
      <p>
        Provision PostgreSQL first. Give each service a separate login and schema. Run the CMS migration
        with <code>headcode --migrate</code> and the Auth migration with <code>node server.mjs --migrate</code>
        using the deployment roles. Set <code>HEADCODE_DATABASE_URL</code> and, for bundled Auth,{" "}
        <code>AUTH_DATABASE_URL</code> to the restricted runtime credentials.
      </p>
      <Command
        tabs={[
          { label: "Docker Compose (bundled auth)", code: "docker compose --profile with-auth up -d" },
          { label: "Uncloud (shared cluster auth)", code: "uc deploy -f compose.yaml" },
        ]}
      />

      <h2>Backups and moving hosts</h2>
      <p>
        PostgreSQL stores drafts, live content, snapshots and media metadata. The files are in{" "}
        <code>/data/media</code>. Pause edits while copying both so the files match their database records.
      </p>
      <ul>
        <li>
          Back up PostgreSQL with <code>infra/postgres/backup.sh</code> in{" "}
          <a href={mstackRepoUrl} target="_blank" rel="noopener noreferrer">mstack</a>.
          Include the separate Auth database and the media volume in your recovery plan.
        </li>
        <li>
          Test the restore on an isolated instance. Verify the live site, a draft preview and an uploaded image
          before switching hosts.
        </li>
      </ul>

      <h2>Let your coding agent run it</h2>
      <Code filename="Prompt" language="text" code={prompt} />

      <Note title="What rollback covers">
        A publish snapshot restores live entries. You still need backups for drafts, access settings and media.
      </Note>

      <p>
        All compose profiles and environment variables are in the{" "}
        <a href={readmeUrl} target="_blank" rel="noopener noreferrer">
          README
        </a>
        . Try it <Link href="/docs/install/local">locally</Link> first: it is the exact same binary.
      </p>
    </DocsPage>
  )
}
