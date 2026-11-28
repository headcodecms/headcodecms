import type { Metadata } from "next"
import Link from "next/link"
import { Code } from "@/components/docs/code"
import { Command } from "@/components/docs/command"
import { DocsPage, Note } from "@/components/docs/docs-page"
import { mstackRepoUrl, readmeUrl } from "@/lib/docs"

export const metadata: Metadata = {
  title: "Self-hosted · Headcode CMS",
  description:
    "Run Headcode CMS entirely on your own server with Docker Compose or Uncloud — Rust binary, embedded Turso, bundled Better Auth, and Next.js.",
}

const prompt = `Deploy Headcode CMS completely self-hosted on my ARM64 server using github.com/headcodecms/headcodecms
and the mstack skills in github.com/markustripp/mstack.
Use Uncloud with bundled auth, configure encrypted restic backups via VACUUM INTO to S3, and run smoke.mjs.`

export default function Page() {
  return (
    <DocsPage
      href="/docs/install/self-hosted"
      title={
        <>
          Your <em>own</em> server
        </>
      }
      lead="One Rust binary with embedded Turso, bundled Better Auth, and standalone Next.js — on any Linux server, without Kubernetes or external databases."
    >
      <h2>What runs</h2>
      <ul>
        <li>
          <strong>Backend</strong>: single-tenant Rust binary (~7–8 MiB RAM idle) with embedded Turso and a persistent{" "}
          <code>/data</code> volume for the <code>.db</code> file and <code>/media</code>
        </li>
        <li>
          <strong>Auth</strong>: Better Auth on Node 26 + <code>node:sqlite</code> (shared across all your services, or
          started alongside Headcode via <code>--profile with-auth</code>)
        </li>
        <li>
          <strong>Site</strong>: Next.js in standalone mode, or hosted on Vercel if you want edge caching
        </li>
      </ul>

      <h2>Quick start with Docker Compose or Uncloud</h2>
      <Command
        tabs={[
          { label: "Docker Compose (bundled auth)", code: "docker compose --profile with-auth up -d" },
          { label: "Uncloud (shared cluster auth)", code: "uc deploy -f compose.yaml" },
        ]}
      />

      <h2>Backups and moving hosts</h2>
      <p>
        Because each site stores its entire state in one Turso file plus <code>/media</code>, backups and migrations
        stay simple:
      </p>
      <ul>
        <li>
          <strong>Backups:</strong> run an online <code>VACUUM INTO</code> snapshot and push it via encrypted{" "}
          <code>restic</code> to S3 (see <code>infra/uncloud/backup.sh</code> in{" "}
          <a href={mstackRepoUrl} target="_blank" rel="noopener noreferrer">
            mstack
          </a>
          ).
        </li>
        <li>
          <strong>Moving servers:</strong> move one container and its <code>.db</code> file across your Uncloud
          WireGuard mesh with zero DNS propagation wait using the <code>mstack-move</code> skill.
        </li>
        <li>
          <strong>5-layer patching:</strong> <code>unattended-upgrades</code> for Linux, daily{" "}
          <code>cargo audit</code> + <code>trivy</code> CVE radar opening agent PRs, fast ARM64 builds, and{" "}
          <code>uc deploy</code>.
        </li>
      </ul>

      <h2>Let your coding agent run it</h2>
      <Code filename="Prompt" language="text" code={prompt} />

      <Note title="Honest trade-off on container swaps">
        Single-writer embedded Turso intentionally trades roughly 1–2 seconds during a backend container swap (
        <code>SIGTERM</code> shutdown + ~14 ms Rust boot) for zero database clusters and rock-solid per-site isolation.
        Cached frontends never notice.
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
