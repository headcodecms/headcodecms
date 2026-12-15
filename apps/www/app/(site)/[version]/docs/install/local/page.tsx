import type { Metadata } from "next"
import Link from "next/link"
import { Code } from "@/components/docs/code"
import { DocsPage, Note } from "@/components/docs/docs-page"
import { readmeUrl } from "@/lib/docs"

export const metadata: Metadata = {
  title: "Install locally · Headcode CMS",
  description:
    "Run the Headcode editor and MCP server locally with embedded Turso and a Next.js site.",
}

const run = `git clone https://github.com/headcodecms/headcodecms.git
cd headcodecms
pnpm install`

const bootstrap = `pnpm --dir apps/base schema
cd apps/backend
cargo run -- schema ../base/headcode.schema.json
cargo run -- seed ../base/headcode.seed.json
cargo run -- invite create admin "Owner"
cd ../..`

const revalidate = `echo "HEADCODE_REVALIDATE_SECRET=$(openssl rand -hex 32)" >> apps/base/.env.local
cd apps/backend
HEADCODE_REVALIDATE_SECRET="$(grep ^HEADCODE_REVALIDATE_SECRET= ../base/.env.local | cut -d= -f2)" \\
  cargo run -- site http://localhost:3082/api/revalidate
cd ../..
pnpm dev`

const prompt = `Run Headcode CMS locally from github.com/headcodecms/headcodecms.
Export the schema and seed entries, load them into embedded Turso, create an initial admin invite,
and configure signed cache revalidation for http://localhost:3082/api/revalidate.`

export default function Page() {
  return (
    <DocsPage
      href="/docs/install/local"
      title={
        <>
          Run it <em>locally</em>
        </>
      }
      lead="The CMS serves the editor and MCP from one Rust process. Next.js renders your website and draft previews."
    >
      <h2>1. Install the tools</h2>
      <ul>
        <li>
          <strong>Node.js</strong> and <strong>pnpm</strong> for the Next.js site and Vite editor
        </li>
        <li>
          <strong>Rust</strong> with <a href="https://rustup.rs">rustup</a> for the <code>mstack</code> backend
        </li>
      </ul>

      <h2>2. Install Headcode and start auth</h2>
      <Code filename="Terminal" language="bash" code={run} />
      <p>
        Run <code>mstack/services/auth</code> separately at <code>http://localhost:3081</code>.
        Include <code>http://localhost:3080/mcp</code> in <code>MCP_RESOURCES</code>.
      </p>

      <h2>3. Initialize a new site</h2>
      <p>
        Before starting the CMS, generate the schema, load the starter content and create an admin invite.
        Keep the printed link for the next step.
      </p>
      <Code filename="Terminal" language="bash" code={bootstrap} />
      <Note title="Upgrading an existing site">
        Keep your data directory and skip the seed and invite commands. Regenerate the schema with{" "}
        <code>pnpm --dir apps/base schema</code> and send it to the running CMS with <code>schema_push</code>.
      </Note>

      <h2>4. Configure cache revalidation and start the site</h2>
      <p>
        When you publish in Headcode, the backend sends an HMAC-signed webhook (<code>x-mstack-signature</code> /{" "}
        <code>x-mstack-timestamp</code>) to refresh cached Next.js pages immediately:
      </p>
      <Code filename="Terminal" language="bash" code={revalidate} />

      <p>
        Open <code>http://localhost:3080/admin?invite=&lt;token&gt;</code> using your invite link.
        The CMS serves the editor at <code>localhost:3080/admin</code> and the MCP endpoint at{" "}
        <code>localhost:3080/mcp</code>. Open <code>localhost:3082</code> for the public site.
      </p>

      <h2>Or let your agent do it</h2>
      <Code filename="Prompt" language="text" code={prompt} />

      <Note title="One database file, easy reset">
        Locally, your embedded Turso database and uploaded media stay inside the project folder. Delete the local data
        directory whenever you want a clean slate.
      </Note>

      <p>
        Verify everything end to end with <code>pnpm lint &amp;&amp; pnpm typecheck &amp;&amp; pnpm test</code>, or take
        it live with <Link href="/docs/install/vercel">Uncloud &amp; Vercel</Link> or{" "}
        <Link href="/docs/install/self-hosted">full self-hosting</Link>. Full flags live in the{" "}
        <a href={readmeUrl} target="_blank" rel="noopener noreferrer">
          README
        </a>
        .
      </p>
    </DocsPage>
  )
}
