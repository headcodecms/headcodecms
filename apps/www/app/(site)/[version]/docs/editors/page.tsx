import type { Metadata } from "next"
import { Code } from "@/components/docs/code"
import { DocsPage, Note } from "@/components/docs/docs-page"

export const metadata: Metadata = {
  title: "Editors and roles · Headcode CMS",
  description:
    "Zero-PII access control in Headcode CMS: short-lived RFC 9068 JWTs, (iss, sub) identities, and hashed one-time invite links.",
}

const cliInvite = `# Create a one-time invite offline or on the server
cargo run -- invite create editor "Anna"

# On first boot with zero admins, read the auto-generated 24h bootstrap token:
uc exec headcode cat /data/bootstrap-invite.txt`

export default function Page() {
  return (
    <DocsPage
      href="/docs/editors"
      title={
        <>
          Editors <em>and</em> zero-PII roles
        </>
      }
      lead="Headcode stores no emails or user profiles. Callers authenticate through your shared Better Auth server, the backend verifies only (iss, sub), and new team members join via hashed one-time invite links."
    >
      <h2>Two roles</h2>
      <ul>
        <li>
          <strong>Editor</strong>: edit drafts, upload and delete media, view preview links, publish, and roll back.
        </li>
        <li>
          <strong>Admin</strong>: everything an editor can do, plus creating/revoking invites, managing members, and
          pushing new schemas.
        </li>
      </ul>
      <p>
        Without a role, a signed-in account can only read public live content and the schema — the same read-only level
        used by our public demo.
      </p>

      <h2>Bootstrapping the first admin</h2>
      <p>
        On first startup with zero admins, <code>headcode serve</code> writes a 24-hour one-time admin invite token (file
        mode <code>0600</code>, never printed to logs) to <code>/data/bootstrap-invite.txt</code> and deletes it
        automatically once redeemed.
      </p>
      <Code filename="Terminal" language="bash" code={cliInvite} />
      <p>
        Open <code>https://mywebsite.com/admin?invite=&lt;token&gt;</code> while signed in (or pass the token to MCP{" "}
        <code>invite_redeem</code>) to claim the role.
      </p>

      <h2>Inviting your team</h2>
      <p>
        Admins can mint new editor or admin invite links either from <code>/admin</code> (Team &amp; Invites) or directly
        from an MCP client:
      </p>
      <Code filename="Prompt" language="text" code='Create a one-time editor invite labeled "Anna" and give me the link.' />
      <p>
        Only the SHA-256 hash of the invite token is stored in PostgreSQL. Once Anna opens the link and authenticates via
        Better Auth, her opaque <code>(iss, sub)</code> identity receives the editor role and the invite is burned.
      </p>

      <h2>The last admin stays</h2>
      <p>A site always keeps at least one admin. Removing the last admin is refused, and membership changes are audited.</p>

      <Note title="Agents inherit your rights — never more">
        When you connect OpenCode, Claude, or ChatGPT over OAuth 2.1, the backend verifies your short-lived JWT via
        multi-issuer JWKS and looks up your role in its own PostgreSQL schema. Revoke a member once and both their admin
        session and their connected agents lose write access immediately.
      </Note>
    </DocsPage>
  )
}
