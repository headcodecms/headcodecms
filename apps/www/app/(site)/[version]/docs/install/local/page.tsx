import type { Metadata } from "next"
import Link from "next/link"
import { Code } from "@/components/docs/code"
import { DocsPage, Note } from "@/components/docs/docs-page"
import { readmeUrl } from "@/lib/docs"

export const metadata: Metadata = {
  title: "Install locally · Headcode CMS",
  description:
    "Run Headcode CMS locally with one command: Rust MCP backend with embedded Turso and plain Next.js site.",
}

const run = `git clone https://github.com/headcodecms/headcodecms.git
cd headcodecms
pnpm install
pnpm dev`

const bootstrap = `pnpm --dir apps/base schema
cd apps/backend
cargo run -- schema ../base/headcode.schema.json
cargo run -- seed ../base/headcode.seed.json
cargo run -- invite create admin "Owner"`

const revalidate = `echo "HEADCODE_REVALIDATE_SECRET=$(openssl rand -hex 32)" >> apps/base/.env.local
cd apps/backend
HEADCODE_REVALIDATE_SECRET="$(grep ^HEADCODE_REVALIDATE_SECRET= ../base/.env.local | cut -d= -f2)" \\
  cargo run -- site http://localhost:3082/api/revalidate`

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
      lead="Everything on your laptop with one command. No Docker, no external Postgres. Embedded Turso compiles right into the Rust binary."
    >
      <h2>1. Install the tools</h2>
      <ul>
        <li>
          <strong>Node.js</strong> and <strong>pnpm</strong> for the Next.js site
        </li>
        <li>
          <strong>Rust</strong> with <a href="https://rustup.rs">rustup</a> for the <code>mstack</code> backend
        </li>
      </ul>

      <h2>2. Start backend and site</h2>
      <Code filename="Terminal" language="bash" code={run} />
      <p>Two local processes start together:</p>
      <ul>
        <li>
          <code>localhost:3080</code>: the single-tenant Rust MCP backend (<code>/mcp</code>, <code>/live</code>,{" "}
          <code>/media</code>, <code>/health</code>) with an embedded Turso <code>.db</code> file
        </li>
        <li>
          <code>localhost:3082</code>: the Next.js website and its <code>/admin</code> UI
        </li>
      </ul>

      <h2>3. Push schema, seed content, and mint your admin invite</h2>
      <p>
        Generate <code>headcode.schema.json</code> and <code>headcode.seed.json</code> from your Zod definitions, load
        them into Turso, and create your first zero-PII admin invite:
      </p>
      <Code filename="Terminal" language="bash" code={bootstrap} />
      <p>
        Open the printed <code>http://localhost:3082/admin?invite=&lt;token&gt;</code> URL in your browser to sign in
        through Better Auth and claim the admin role.
      </p>

      <h2>4. Enable signed cache revalidation</h2>
      <p>
        When you publish in Headcode, the backend sends an HMAC-signed webhook (<code>x-mstack-signature</code> /{" "}
        <code>x-mstack-timestamp</code>) to refresh cached Next.js pages immediately:
      </p>
      <Code filename="Terminal" language="bash" code={revalidate} />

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
