import type { Metadata } from "next"
import Link from "next/link"
import { Command } from "@/components/docs/command"
import { DocsPage, Note } from "@/components/docs/docs-page"
import { demoMcpUrl } from "@/lib/docs"

export const metadata: Metadata = {
  title: "Connect your AI · Headcode CMS",
  description:
    "Connect OpenCode, Claude Code, Codex, Claude, ChatGPT or Grok to your Headcode CMS MCP server over OAuth 2.1.",
}

export default function Page() {
  return (
    <DocsPage
      href="/docs/connect"
      title={
        <>
          Connect <em>your AI</em>
        </>
      }
      lead="Every Headcode site exposes its own single-tenant Streamable HTTP MCP server at /mcp. Add the URL once, sign in via OAuth 2.1, and your agent inherits your exact permissions."
    >
      <h2>One clean endpoint per site</h2>
      <p>
        Because every Headcode backend is single-tenant, there is no <code>/p/&lt;project&gt;/mcp</code> prefix.
        Your MCP endpoint is simply <code>https://cms.mywebsite.com/mcp</code> (or{" "}
        <code>{demoMcpUrl}</code> for the public read-only demo).
      </p>
      <p>
        The server advertises OAuth 2.1 Protected Resource Metadata, so modern MCP clients discover your Better Auth
        login page and register themselves automatically — no static API keys to copy.
      </p>

      <h2>Connect from the terminal</h2>
      <Command
        tabs={[
          {
            label: "Claude Code",
            code: `claude mcp add --transport http headcode ${demoMcpUrl}`,
          },
          {
            label: "Codex",
            code: `codex mcp add headcode --url ${demoMcpUrl}\ncodex mcp login headcode`,
          },
          {
            label: "OpenCode",
            code: `opencode mcp add --global headcode --url ${demoMcpUrl}\nopencode mcp auth headcode`,
          },
        ]}
      />
      <p>
        Your browser opens the Better Auth sign-in and consent screen. Confirm once, and your client receives a
        short-lived access token scoped to this backend.
      </p>

      <h2>Claude, ChatGPT, and Grok apps</h2>
      <p>
        Add your <code>/mcp</code> URL as a custom MCP connector with OAuth authentication, sign in with your account,
        and start working directly from chat.
      </p>

      <h2>22 MCP tools + built-in MCP Skills</h2>
      <p>
        Built on <code>rmcp 3.11</code> with <code>skills-fs</code>, the backend serves both typed tools and
        SHA-256-verified editorial, publish, and admin skills right from the server:
      </p>
      <ul>
        <li>
          <strong>Schema:</strong> <code>schema_get</code>, <code>schema_push</code>
        </li>
        <li>
          <strong>Entries &amp; drafts:</strong> <code>entries_list</code>, <code>entry_get</code>,{" "}
          <code>entry_update</code>, <code>entry_delete</code>, <code>changes_list</code>, <code>draft_reset</code>
        </li>
        <li>
          <strong>Publishing &amp; rollback:</strong> <code>publish</code>, <code>snapshots_list</code>,{" "}
          <code>rollback</code>
        </li>
        <li>
          <strong>Preview &amp; media:</strong> <code>preview_link</code>, <code>preview_rotate</code>,{" "}
          <code>media_list</code>, <code>media_add</code>, <code>media_delete</code>
        </li>
        <li>
          <strong>Team and invites:</strong> <code>members_list</code>, <code>invite_create</code>,{" "}
          <code>invite_revoke</code>, <code>invite_redeem</code>, <code>member_role</code>, <code>member_revoke</code>
        </li>
      </ul>

      <h2>What to ask</h2>
      <ul>
        <li>“Read the site schema and list all current pages.”</li>
        <li>“Draft a new article about single-tenant Rust MCP backends and save it to draft.”</li>
        <li>“Show me the preview link and list every entry that differs from live.”</li>
        <li>“Fix the typo in the hero title on live, then ask me before touching draft.”</li>
      </ul>

      <Note title="Draft by default, live only when asked">
        Agents edit the draft first. Writing straight to live requires an explicit request, and never silently overwrites
        an in-progress draft. See <Link href="/docs/publishing">Draft and publish</Link>.
      </Note>
    </DocsPage>
  )
}
