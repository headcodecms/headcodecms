import type { Metadata } from "next"
import Link from "next/link"
import { Command } from "@/components/docs/command"
import { DocsPage, Note } from "@/components/docs/docs-page"
import { mstackRepoUrl, readmeUrl } from "@/lib/docs"

export const metadata: Metadata = {
  title: "Docs · Headcode CMS",
  description:
    "Headcode CMS is a single-tenant Rust MCP backend on mstack paired with a plain Next.js site and shared Better Auth.",
}

export default function Page() {
  return (
    <DocsPage
      href="/docs"
      title={
        <>
          Set up by <em>your agent</em>
        </>
      }
      lead="Headcode pairs a single-tenant Rust MCP backend (built on mstack with embedded Turso) with a plain Next.js site and shared zero-PII auth. Your coding agent sets it up; people and agents edit the same draft."
    >
      <Note title="Built on mstack">
        Headcode CMS runs on{" "}
        <a href={mstackRepoUrl} target="_blank" rel="noopener noreferrer">
          mstack
        </a>{" "}
        (single-tenant Rust + embedded Turso) on the <code>main</code> branch. Older releases remain available on the{" "}
        <code>v3</code> and <code>v2</code> branches.
      </Note>

      <h2>What you get</h2>
      <ul>
        <li>
          <strong>Your website</strong>: plain Next.js with <code>&apos;use cache&apos;</code>, Vercel Image
          Optimization from <code>/media/**</code>, <code>?md</code> Markdown views on every page, and{" "}
          <code>/llms.txt</code>.
        </li>
        <li>
          <strong>An admin UI</strong> at <code>/admin</code> for Content, Images, Publish, and Zero-PII Team &amp;
          Invites.
        </li>
        <li>
          <strong>A single-tenant MCP server</strong> at <code>/mcp</code> with 23 tools and built-in MCP Skills (
          <code>skills-fs</code>) for OpenCode, Claude, ChatGPT, and your own agents.
        </li>
      </ul>

      <h2>How it is built</h2>
      <ul>
        <li>
          <strong>Backend (<code>apps/backend</code>)</strong>: one Rust binary on <code>mstack</code> using{" "}
          <code>axum</code>, <code>rmcp 3.11</code> (the official Rust SDK for MCP, the protocol from Anthropic), and
          native embedded <code>turso 0.9</code>. It serves the editor at <code>/admin</code> and MCP at <code>/mcp</code>,
          stores media on a local volume and validates content against your JSON Schema.
        </li>
        <li>
          <strong>Site (<code>apps/base</code>)</strong>: plain Next.js + shadcn/ui. Sections are Zod schemas in{" "}
          <code>headcode/sections.ts</code>. Publishing triggers an HMAC-signed webhook to <code>/api/revalidate</code>.
        </li>
        <li>
          <strong>Auth (<code>mstack/services/auth</code>)</strong>: shared Better Auth server (Magic Link default,
          OAuth 2.1 with dynamic client registration). Deployed once per cluster, or bundled with{" "}
          <code>compose.yaml --profile with-auth</code> for standalone setups.
        </li>
      </ul>

      <h2>What you need</h2>
      <p>A coding agent that can read skills and run CLI commands. OpenCode, Claude Code, and Codex all work well.</p>
      <Command
        tabs={[
          { label: "Claude Code", code: "npm install -g @anthropic-ai/claude-code" },
          { label: "OpenCode", code: "brew install anomalyco/tap/opencode-v2" },
          { label: "Codex", code: "npm install -g @openai/codex" },
        ]}
      />

      <h2>Pick where it runs</h2>
      <ul>
        <li>
          <Link href="/docs/install/local">Local</Link>: backend with embedded Turso and Next.js site with one command.
          No Docker, no database server.
        </li>
        <li>
          <Link href="/docs/install/vercel">Uncloud &amp; Vercel</Link>: Rust backend on a €4 ARM64 server with Uncloud,
          Next.js frontend on Vercel. Recommended for production.
        </li>
        <li>
          <Link href="/docs/install/self-hosted">Self-hosted</Link>: backend, bundled auth, and Next.js in Docker
          Compose or Uncloud on your own server.
        </li>
      </ul>

      <h2>Technical details</h2>
      <p>
        Every CLI flag, environment variable, and agent playbook is in the{" "}
        <a href={readmeUrl} target="_blank" rel="noopener noreferrer">
          README on GitHub
        </a>{" "}
        and in <code>skills/headcode-init/SKILL.md</code>.
      </p>
    </DocsPage>
  )
}
