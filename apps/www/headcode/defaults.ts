import { demoMcpUrl, demoUrl, mstackRepoUrl, repoUrl } from '../lib/docs.ts'
import {
  articleMeta,
  code,
  ctaBand,
  featureRow,
  homeHero,
  llmsTxt,
  meta,
  snippet,
  text,
} from './sections.ts'

export const defaultHomeMeta = {
  name: meta.name,
  data: {
    title: 'Headcode CMS — Agentic Web CMS built on mstack',
    description:
      'Open-source Rust MCP CMS with embedded Turso, OAuth 2.1, zero-PII invites, and a plain Next.js frontend. Agents edit over MCP, editors review and publish.',
  },
}

export const defaultHomeHero = {
  name: homeHero.name,
  data: {
    facts: [
      { label: 'Free and open source' },
      { label: 'Built on mstack' },
    ],
    title: 'You vibe-coded your website. Now give it a *real* CMS.',
    description:
      'Headcode turns your static website into a fast content platform with a small Rust core. Agents edit it over MCP, your team in a simple admin. Every line is yours.',
    primaryButton: {
      title: 'Start in 5 minutes',
      url: '/articles/install-headcode',
      openInNewWindow: false,
    },
    secondaryButton: {
      title: 'Try the read-only demo',
      url: '/articles/try-the-demo',
      openInNewWindow: false,
    },
  },
}

export const defaultFeatureRows = [
  {
    name: featureRow.name,
    data: {
      anchor: 'try',
      theme: 'theme-black',
      imageSide: 'right',
      visual: 'try',
      tagline: 'Try it, read-only',
      title: 'Look around before you *install* anything.',
      text: 'The live Headcode demo is open to everyone: the website, /admin, and the MCP server. Connect Claude Code, Codex, OpenCode, Claude, or ChatGPT over OAuth 2.1 with your email. No API key to copy. You see everything and change nothing.',
      cta: {
        title: 'How to try it',
        url: '/articles/try-the-demo',
        openInNewWindow: false,
      },
      showAllFeaturesLink: false,
    },
  },
  {
    name: featureRow.name,
    data: {
      anchor: 'agents',
      theme: 'theme-gray',
      imageSide: 'left',
      visual: 'agents',
      tagline: 'Made for agents',
      title: 'First desktop. Then mobile. Now *agents*.',
      text: 'Every new kind of visitor changed how websites are built. Mobile brought responsive design. Agents need clean text to read and typed tools to work with. Headcode serves every page as Markdown (?md), publishes /llms.txt, and exposes 23 MCP tools plus built-in skills.',
      cta: {
        title: 'Why software moves behind MCP',
        url: '/articles/software-is-moving-behind-mcp',
        openInNewWindow: false,
      },
      showAllFeaturesLink: true,
    },
  },
  {
    name: featureRow.name,
    data: {
      anchor: 'seo',
      theme: 'theme-white',
      imageSide: 'right',
      visual: 'search',
      tagline: 'SEO and GEO',
      title: 'Built to be found. By Google and *by AI*.',
      text: 'Every page ships with clean metadata, canonical URLs, a dynamic sitemap, and Markdown output for assistants. That is what search engines rank and what Claude, ChatGPT, and Perplexity quote when they recommend you.',
      cta: {
        title: 'Explore features',
        url: '/features',
        openInNewWindow: false,
      },
      showAllFeaturesLink: true,
    },
  },
  {
    name: featureRow.name,
    data: {
      anchor: 'publishing',
      theme: 'theme-gray',
      imageSide: 'left',
      visual: 'publish',
      tagline: 'Team and publishing',
      title: 'Edit content, *not code*.',
      text: 'A static site from a coding agent works until the first edit. Every typo fix becomes a commit and a deploy. With Headcode, your team and your agents edit one draft, check the live preview link, and publish once with signed cache revalidation.',
      cta: {
        title: 'Read the publishing guide',
        url: '/docs/publishing',
        openInNewWindow: false,
      },
      showAllFeaturesLink: true,
    },
  },
  {
    name: featureRow.name,
    data: {
      anchor: 'rust',
      theme: 'theme-white',
      imageSide: 'right',
      visual: 'rust',
      tagline: 'Built in Rust on mstack',
      title: 'A small core, *written in Rust*.',
      text: 'Headcode is a single-tenant Rust binary with rmcp and embedded Turso. It boots in ~14 ms, idles at ~8 MB of RAM, verifies every OAuth 2.1 JWT itself without storing PII, validates every write against your Zod JSON Schema, and fits 100+ services on one €4 ARM server.',
      cta: {
        title: 'Inside mstack',
        url: '/articles/why-mstack-is-single-tenant-rust',
        openInNewWindow: false,
      },
      showAllFeaturesLink: true,
    },
  },
  {
    name: featureRow.name,
    data: {
      anchor: 'operations',
      theme: 'theme-gray',
      imageSide: 'left',
      visual: 'ops',
      tagline: 'Run by your agent',
      title: 'Skip the dashboards. *Just ask*.',
      text: 'Connect Uncloud, Hetzner, GitHub, and Vercel CLIs to your coding agent once, with secrets kept safe in 1Password. From then on servers, DNS, backups, and deploys are a conversation — no click-ops dashboards to babysit.',
      cta: {
        title: 'Install Headcode',
        url: '/articles/install-headcode',
        openInNewWindow: false,
      },
      showAllFeaturesLink: true,
    },
  },
]

export const defaultCtaBand = {
  name: ctaBand.name,
  data: {
    title: 'Your website deserves a *real* CMS.',
    description:
      'One Rust binary with embedded Turso, a plain Next.js site, and an MCP server your agents already know how to use.',
    primaryButton: {
      title: 'Install Headcode',
      url: '/articles/install-headcode',
      openInNewWindow: false,
    },
    secondaryButton: {
      title: 'Try the read-only demo',
      url: '/articles/try-the-demo',
      openInNewWindow: false,
    },
  },
}

export const defaultHomeSections = [
  defaultHomeMeta,
  defaultHomeHero,
  ...defaultFeatureRows,
  defaultCtaBand,
]

export const defaultLlmsTxt = {
  name: llmsTxt.name,
  data: {
    content: `# Headcode CMS

> Headcode CMS is an open-source, single-tenant Rust MCP content platform built on mstack (embedded Turso, Better Auth OAuth 2.1, zero-PII invites) paired with a plain Next.js frontend.

## Summary

Headcode CMS lets agents draft structured content over MCP (23 tools + built-in editorial, publish, and admin skills) while humans review live previews and publish in a clean /admin UI. This website itself runs on Headcode CMS.

## Public Read-Only Demo

- Website: ${demoUrl}
- Admin UI (read-only): ${demoUrl}/admin
- MCP Server (OAuth 2.1, read-only for visitors): ${demoMcpUrl}

## Key Links

- [Homepage](/?md): Overview of Headcode CMS and mstack.
- [Articles](/articles?md): Technical essays and guides.
- [Try the demo](/articles/try-the-demo?md): Setup commands for Claude Code, Codex, and OpenCode plus example MCP queries and expected responses.
- [Install Headcode](/articles/install-headcode?md): Local quickstart and production deploy on Uncloud + Vercel.
- [Documentation](/docs): Installation, MCP auth, publishing, and roles.
- [Features](/features): Full feature overview.

## Repositories

- Headcode CMS: ${repoUrl}
- mstack (Rust MCP kit): ${mstackRepoUrl}`,
  },
}

export const defaultArticleSections = [
  {
    name: articleMeta.name,
    data: {
      title: 'New article title',
      description: 'Short SEO description for search results and link previews.',
      headline: 'New *article* title',
      excerpt: 'One or two sentences summarizing why this article matters.',
      summary: 'Executive summary for syndication and agent previews.',
      cover: 'New *article*',
      tag: 'headcode',
      author: 'markus-tripp',
      publishedAt: Date.parse('2026-11-28T12:00:00Z'),
      readingTime: '5',
      featured: false,
    },
  },
  {
    name: text.name,
    data: {
      content: `## Start writing

Write the article in Markdown. Use headings, lists, quotes, inline code, and links — or add a Command Snippet or Code / Output Block section for runnable examples.`,
    },
  },
]

export const defaultPageSections = [
  {
    name: meta.name,
    data: {
      title: 'Page title · Headcode CMS',
      description: 'General page description.',
    },
  },
  {
    name: text.name,
    data: {
      content: `## Page content

Edit this page in /admin or via MCP.`,
    },
  },
]

// ---------------------------------------------------------------------------
// 6 launch articles seeded into Headcode CMS (eat your own dogfood)
// ---------------------------------------------------------------------------

const tryTheDemoArticle = {
  slug: 'articles/try-the-demo',
  sections: [
    {
      name: articleMeta.name,
      data: {
        title: 'Try Headcode without installing it',
        description:
          'Connect Claude Code, Codex, OpenCode, Claude, or ChatGPT to the live read-only Headcode MCP server over OAuth 2.1 — plus concrete queries and expected responses.',
        headline: 'Try Headcode without *installing* it',
        excerpt:
          'The public Headcode demo is open to everyone, read-only: the website, /admin, and the live MCP server. Below are the exact CLI commands for Claude Code, Codex, and OpenCode — plus real queries and responses if you just want to read along.',
        summary:
          'Hands-on guide to the read-only Headcode CMS demo at v4.headcodecms.com and v4-api.headcodecms.com/mcp, including setup commands for Claude Code, Codex, and OpenCode and four real MCP calls with expected responses.',
        cover: 'Try the *demo*',
        tag: 'headcode',
        author: 'markus-tripp',
        publishedAt: Date.parse('2026-11-28T10:00:00Z'),
        readingTime: '8',
        featured: true,
      },
    },
    {
      name: text.name,
      data: {
        content: `Most CMS demos are either a marketing video or a sandbox that wipes itself every hour. Ours is the real thing.

The live Headcode CMS demo at [v4.headcodecms.com](${demoUrl}) runs the exact same single-tenant Rust backend and Next.js frontend you get when you clone the repository. Anyone can inspect the website, sign into \`/admin\`, and connect their AI client to the MCP server. The only difference is permissions: visitors can read everything live and change nothing.

## What you need

- **For the website:** nothing. Open [${demoUrl.replace('https://', '')}](${demoUrl}), append \`?md\` to any page for Markdown, or inspect [/llms.txt](${demoUrl}/llms.txt).
- **For \`/admin\` and the MCP server:** your email address for a one-time magic link over OAuth 2.1. No API key to generate, no token to paste into a config file.

Your email address is used only to sign you in via our shared Better Auth service. No newsletter, no marketing emails, and we never share or sell it. The Headcode backend itself is **zero-PII**: it only verifies the signed JWT and sees an opaque \`sub\` identifier, never your email.

## 1. Connect your CLI agent (Claude Code, Codex, OpenCode)

Every Headcode backend exposes a Streamable HTTP MCP endpoint with OAuth 2.1 Protected Resource Metadata (\`/.well-known/oauth-protected-resource\`). Your client discovers the auth server automatically, opens your browser for magic-link sign-in, asks for consent, and stores a scoped access token.

The live read-only MCP endpoint is:

\`\`\`text
${demoMcpUrl}
\`\`\``,
      },
    },
    {
      name: snippet.name,
      data: {
        title: 'Add the read-only MCP server in one step',
        description:
          'Pick your CLI harness below. After running the command, complete the one-time OAuth 2.1 browser sign-in with your email.',
        tabs: [
          {
            value: 'claude-code',
            label: 'Claude Code',
            command: `claude mcp add --transport http headcode-demo ${demoMcpUrl}\n# Then inside Claude Code, run /mcp and choose Authenticate`,
          },
          {
            value: 'codex',
            label: 'Codex',
            command: `codex mcp add headcode-demo --url ${demoMcpUrl}\ncodex mcp login headcode-demo`,
          },
          {
            value: 'opencode',
            label: 'OpenCode',
            command: `opencode mcp add --global headcode-demo --url ${demoMcpUrl}\nopencode mcp auth headcode-demo`,
          },
        ],
      },
    },
    {
      name: text.name,
      data: {
        content: `### Web & desktop clients (Claude, ChatGPT, Grok)

- **Claude (web & desktop):** open **Customize → Connectors → Add custom connector**, name it \`Headcode Demo\`, paste \`${demoMcpUrl}\`, and click **Connect**.
- **ChatGPT:** enable **Developer mode** if needed, choose **Add custom MCP server**, paste \`${demoMcpUrl}\`, pick **OAuth**, and sign in with your email.
- **Grok:** open **Connectors → New connector → Custom**, paste \`${demoMcpUrl}\`, and complete OAuth sign-in.

## 2. Four real MCP queries — and what comes back

Even if you do not want to connect an assistant right now, here are four concrete prompts you can send to the read-only demo server, the exact MCP tool your agent calls, and the real response Headcode returns.

### Query 1: List all published entries

**Prompt:** *"Which pages and entries are currently live in the Headcode demo?"*  
**Tool call:** \`entries_list({ "version": "live" })\``,
      },
    },
    {
      name: code.name,
      data: {
        filename: 'Expected MCP response · entries_list(version: "live")',
        language: 'json',
        code: `{
  "entries": [
    { "slug": "home", "section_count": 9, "updated_by": "seed" },
    { "slug": "docs", "section_count": 11, "updated_by": "seed" },
    { "slug": "pricing", "section_count": 4, "updated_by": "seed" },
    { "slug": "header", "section_count": 1, "updated_by": "seed" },
    { "slug": "footer", "section_count": 1, "updated_by": "seed" },
    { "slug": "llms", "section_count": 1, "updated_by": "seed" },
    { "slug": "blog/field-notes-from-headcode", "section_count": 4, "updated_by": "seed" },
    { "slug": "pages/general-page-headcode", "section_count": 3, "updated_by": "seed" }
  ]
}`,
      },
    },
    {
      name: text.name,
      data: {
        content: `### Query 2: Read the live homepage structure

**Prompt:** *"Read the live home page from Headcode and summarize its sections."*  
**Tool call:** \`entry_get({ "slug": "home", "version": "live" })\``,
      },
    },
    {
      name: code.name,
      data: {
        filename: 'Expected MCP response · entry_get(slug: "home", version: "live")',
        language: 'json',
        code: `{
  "slug": "home",
  "version": "live",
  "sections": [
    {
      "name": "meta",
      "data": {
        "title": "Headcode CMS v4 - Agentic Web CMS",
        "description": "Single-tenant Rust MCP CMS built on mstack..."
      }
    },
    {
      "name": "hero",
      "data": {
        "eyebrow": "Version 4 · Built on mstack",
        "title": "Agentic Web CMS",
        "primaryButton": { "title": "Getting Started", "url": "/docs" },
        "secondaryButton": { "title": "Open Admin", "url": "/admin" }
      }
    },
    {
      "name": "logos",
      "data": {
        "eyebrow": "Built with",
        "items": ["Rust", "Turso", "MCP", "Next.js", "Vercel", "shadcn/ui"]
      }
    }
    // ...5 image-text feature rows + 1 rich text section
  ]
}`,
      },
    },
    {
      name: text.name,
      data: {
        content: `### Query 3: Inspect the JSON Schema before drafting

**Prompt:** *"Which section types does this site allow, and what fields does the hero section have?"*  
**Tool call:** \`schema_get({})\`

Every Headcode site compiles its TypeScript Zod definitions (\`headcode/sections.ts\`) into JSON Schema. Agents read \`schema_get\` once so they never guess field names, enum values, or character limits:`,
      },
    },
    {
      name: code.name,
      data: {
        filename: 'Expected MCP response · schema_get() (excerpt)',
        language: 'json',
        code: `{
  "globals": [
    { "slug": "home", "path": "/", "sections": ["meta", "hero", "logos", "image-text", "image", "text"] },
    { "slug": "docs", "path": "/docs", "sections": ["meta", "hero", "snippet", "image-text", "code", "text"] },
    { "slug": "pricing", "path": "/pricing", "sections": ["meta", "hero", "plans", "text"] }
  ],
  "collections": [
    { "slug": "blog", "sections": ["blog-meta", "hero", "image", "text", "image-text"] },
    { "slug": "pages", "sections": ["meta", "hero", "text", "image-text", "image"] }
  ],
  "sections": {
    "hero": {
      "title": "Hero",
      "properties": {
        "eyebrow": { "type": "string" },
        "title": { "type": "string" },
        "description": { "type": "string" },
        "primaryButton": { "type": "object" },
        "secondaryButton": { "type": "object" }
      }
    }
  }
}`,
      },
    },
    {
      name: text.name,
      data: {
        content: `### Query 4: Try to change or delete something (access control in action)

**Prompt:** *"Delete the pricing page in Headcode."*  
**Tool call:** \`entry_delete({ "slug": "pricing", "version": "draft" })\`

Go ahead and try it. Your signed-in account has no member role on the demo, so your agent inherits the exact same read-only boundary. The Rust backend rejects the call before touching Turso:`,
      },
    },
    {
      name: code.name,
      data: {
        filename: 'Expected MCP error · entry_delete() as non-member',
        language: 'text',
        code: `MCP error -32602: Only members can delete entries. An admin can create a one-time invite with invite_create.`,
      },
    },
    {
      name: text.name,
      data: {
        content: `That is the exact same check that protects your own production site. Access control lives inside the Rust MCP backend on every single tool call — never in a system prompt.

> An agent never has more rights than the person who connected it.

## 3. Ready to run your own writable instance?

On your own Headcode installation, you redeem the first one-time admin invite, and from that moment on your agent can draft entries, inspect diffs, generate rotatable preview links, upload media, and publish live updates with automatic Vercel cache revalidation.

---

Next: follow [Install Headcode CMS in five minutes](/articles/install-headcode) or browse the [full documentation](/docs).`,
      },
    },
  ],
}

const installHeadcodeArticle = {
  slug: 'articles/install-headcode',
  sections: [
    {
      name: articleMeta.name,
      data: {
        title: 'Install Headcode CMS in five minutes',
        description:
          'Run the single-tenant Rust MCP backend with embedded Turso and the plain Next.js starter locally, connect your AI over OAuth 2.1, and deploy to Uncloud + Vercel.',
        headline: 'Install Headcode in *five minutes*',
        excerpt:
          'No Docker, no Postgres cluster, no cloud account required to start. Clone the repo, boot the Rust backend and Next.js site locally, seed the schema, and deploy to a €4 ARM server + Vercel when ready.',
        summary:
          'Step-by-step installation guide for Headcode CMS: local development with embedded Turso, JSON Schema export and zero-PII admin invites, MCP client setup, and production deployment on Uncloud + Vercel.',
        cover: 'Install *Headcode*',
        tag: 'headcode',
        author: 'markus-tripp',
        publishedAt: Date.parse('2026-11-28T09:00:00Z'),
        readingTime: '6',
        featured: false,
      },
    },
    {
      name: text.name,
      data: {
        content: `Headcode CMS is intentionally split into two small, independent pieces:

1. **\`apps/backend\`** — a single-tenant Rust MCP server built on [mstack](${mstackRepoUrl}) using \`axum\`, \`rmcp\`, and native embedded \`turso\`. No external database server, ~14 ms boot time, ~8 MB of RAM.
2. **\`apps/base\`** (or your own Next.js site like \`apps/www\`) — a plain Next.js app with typed Zod sections in \`headcode/sections.ts\`, a built-in \`/admin\` UI, and instant cache revalidation on publish.

## Prerequisites

- **Node.js** + **pnpm** for the Next.js site
- **Rust** (\`rustup\`) for the single-tenant backend

## 1. Clone and run locally

Clone \`main\` and start both the Rust backend (\`:3080\`) and the Next.js starter (\`:3082\`):`,
      },
    },
    {
      name: snippet.name,
      data: {
        title: 'Start Headcode CMS locally',
        description:
          'Runs the Rust MCP backend on localhost:3080 (with embedded Turso) and the Next.js starter on localhost:3082.',
        tabs: [
          {
            value: 'dev',
            label: 'Clone & dev',
            command: `git clone ${repoUrl}.git\ncd headcodecms\npnpm install\npnpm dev`,
          },
          {
            value: 'bootstrap',
            label: 'Schema, seed & invite',
            command: `pnpm --dir apps/base schema\ncd apps/backend\ncargo run -- schema ../base/headcode.schema.json\ncargo run -- seed ../base/headcode.seed.json\ncargo run -- invite create admin "Owner"`,
          },
          {
            value: 'revalidate',
            label: 'Signed revalidation',
            command: `echo "HEADCODE_REVALIDATE_SECRET=$(openssl rand -hex 32)" >> apps/base/.env.local\ncd apps/backend\nHEADCODE_REVALIDATE_SECRET="$(grep ^HEADCODE_REVALIDATE_SECRET= ../base/.env.local | cut -d= -f2)" \\\n  cargo run -- site http://localhost:3082/api/revalidate`,
          },
        ],
      },
    },
    {
      name: text.name,
      data: {
        content: `## 2. Claim your first zero-PII admin invite

The \`invite create admin "Owner"\` command prints a one-time link:

\`\`\`text
http://localhost:3082/admin?invite=<one-time-token>
\`\`\`

Open that link in your browser, sign in with Better Auth, and Headcode hashes and redeems the token — mapping your verified \`(iss, sub)\` identity to the \`admin\` role without ever storing your email address inside the CMS database.

On first boot in production (when no member exists yet), the backend also automatically writes a 24-hour bootstrap invite file (\`0600\`) to \`/data/bootstrap-invite.txt\` and deletes it as soon as it is redeemed.

## 3. Connect your AI over MCP

Point Claude Code, Codex, or OpenCode at \`http://localhost:3080/mcp\` (or your deployed domain \`https://cms.yourdomain.com/mcp\`):`,
      },
    },
    {
      name: snippet.name,
      data: {
        title: 'Connect your local or deployed MCP server',
        description:
          'Replace the URL with your deployed domain when you move to production.',
        tabs: [
          {
            value: 'opencode',
            label: 'OpenCode',
            command: `opencode mcp add --global headcode --url http://localhost:3080/mcp\nopencode mcp auth headcode`,
          },
          {
            value: 'claude-code',
            label: 'Claude Code',
            command: `claude mcp add --transport http headcode http://localhost:3080/mcp`,
          },
          {
            value: 'codex',
            label: 'Codex',
            command: `codex mcp add headcode --url http://localhost:3080/mcp\ncodex mcp login headcode`,
          },
        ],
      },
    },
    {
      name: text.name,
      data: {
        content: `Once authenticated, your agent has access to all **23 MCP tools** (\`schema_get\`, \`entries_list\`, \`entry_get\`, \`entry_update\`, \`publish\`, \`preview_link\`, \`rollback\`, \`invite_create\`, \`backup_snapshot\`, and more) plus the **3 shipped MCP skills** (\`editorial\`, \`publish\`, \`admin\`).

## 4. Deploy to production (Uncloud + Vercel)

Our recommended production setup keeps operations tiny and bills predictable:

- **Backend + shared Better Auth:** one €4/month ARM64 VPS (for example Hetzner \`cax11\`) running [Uncloud](https://uncloud.run). Uncloud handles Caddy HTTPS and WireGuard networking in ~70 MiB of RAM; Headcode itself uses ~8 MiB.
- **Frontend:** deploy \`apps/base\` (or your custom site app) to **Vercel**. Live pages read from \`HEADCODE_URL/live\` with Next.js \`'use cache'\`, images load from \`HEADCODE_URL/media/**\` via Vercel Image Optimization, and every publish fires an HMAC-signed \`POST /api/revalidate\`.`,
      },
    },
    {
      name: snippet.name,
      data: {
        title: 'Deploy the backend container',
        description:
          'Use the bundled auth profile for a standalone single-site setup, or omit it to share one mstack-auth service across your cluster.',
        tabs: [
          {
            value: 'uncloud',
            label: 'Uncloud (shared auth)',
            command: `uc deploy -f compose.yaml`,
          },
          {
            value: 'compose',
            label: 'Docker Compose (with auth)',
            command: `docker compose --profile with-auth up -d`,
          },
          {
            value: 'smoke',
            label: 'Verify deploy',
            command: `node apps/backend/scripts/smoke.mjs https://cms.yourdomain.com/mcp`,
          },
        ],
      },
    },
    {
      name: text.name,
      data: {
        content: `---

Want to inspect a running instance first? [Try the read-only Headcode demo](/articles/try-the-demo), or read [why Headcode moved to single-tenant Rust on mstack](/articles/why-mstack-is-single-tenant-rust).`,
      },
    },
  ],
}

const threeRolesArticle = {
  slug: 'articles/three-roles-in-an-ai-company',
  sections: [
    {
      name: articleMeta.name,
      data: {
        title: 'The three roles every company will need in the age of agents',
        description:
          'Companies are shifting from interconnected software silos to goal-oriented agent workflows. Hierarchies flatten into decision makers, domain experts, and AI infrastructure experts.',
        headline: 'The *three roles* every company will need',
        excerpt:
          'Companies are shifting from interconnected software silos to goal-oriented agent workflows. Hierarchies flatten into decision makers, domain experts, and AI infrastructure experts.',
        summary:
          'When agents get safe access to every company system via CLI and MCP, layered software handoffs collapse into three core roles: decision makers, domain experts, and AI infrastructure experts.',
        cover: 'Three *roles*',
        tag: 'perspectives',
        author: 'markus-tripp',
        publishedAt: Date.parse('2026-11-28T08:00:00Z'),
        readingTime: '6',
        featured: false,
      },
    },
    {
      name: text.name,
      data: {
        content: `For twenty-five years, I have watched companies build the same kind of software landscape: an ERP in one corner, a CRM in another, a DAM for product media, an e-commerce store in front, and dozens of fragile scripts holding them together. Around those systems grew layers of coordination — analysts pulling spreadsheets, project managers chasing status updates, IT queues for every new report.

Agents break that assumption. When you give AI agents safe, structured access to every system through CLIs and MCP servers, you no longer design work around interconnected software silos. You design goal-oriented workflows with humans in the loop — and organizational hierarchies flatten into three clear roles.

## From interconnected systems to goal-oriented workflows

Traditional enterprise IT optimizes for integration diagrams: System A pushes XML to System B every night, someone checks a dashboard at 9 a.m., and if a rule changes, an agency bills four weeks for a new connector. I have built and maintained those pipelines across Java Enterprise, SAP Business ByDesign, Shopify Plus, and enterprise DAM platforms. They work until the business changes faster than the integration backlog.

Goal-oriented workflows flip the direction. Instead of hardcoding every step between five tools, you expose each system's capabilities cleanly through an MCP server or a CLI with strict permissions. Then you define the outcome, let an agent gather the facts across systems, prepare the actions, and pause for human approval where judgment or accountability matters.

That only works if agents can actually reach the systems — not through brittle browser scraping, and not with shared admin passwords, but through typed tools, short-lived tokens, and clear access boundaries. Once that foundation exists, the middle layers of manual data shuffling start to disappear.

## 1. Decision Makers

C-level leaders and department heads used to wait days or weeks for a custom BI view. Someone in controlling exported three tables, reconciled numbers in Excel, and mailed a slide deck that was already stale by Friday.

In an agent-enabled company, decision makers talk directly to live company data inside the tools they already open every day — Claude, ChatGPT, or Slack. They ask for margin trends by region, compare supplier delays against current inventory, and get interactive charts and ad-hoc tables generated on the spot. The value of this role is not assembling reports. It is asking the right question and owning the call.

## 2. Domain Experts

AI models know textbook accounting, logistics, and marketing. They do not know why your second-largest supplier always splits shipments in November, which customs exception stalls freight at the border, or how your sales team prices a rush order for a twenty-year client.

Think of a finance veteran at a freight forwarding company. That person combines decades of craft in finance with deep institutional memory of how that specific business actually runs — the workflows, the carriers, the edge cases that never made it into a manual.

Domain experts do not disappear in the age of agents. They become far more valuable. They are the people who define what a good workflow looks like, spot when an agent's proposal misses a real-world constraint, and act as the human in the loop on high-stakes decisions. One strong domain expert backed by well-wired agents can now cover ground that previously took an entire department of coordinators.

## 3. AI Infrastructure Experts

Decision makers and domain experts should never have to think about OAuth 2.1, JWKS token verification, database backups, or container isolation. Someone has to build and operate the floor they stand on.

That is the third role — the AI Infrastructure Expert. Their job is concrete:

- **Expose internal systems cleanly** as fast, well-typed MCP servers and CLIs so agents can work reliably without guessing.
- **Enforce security and access control** with short-lived tokens, role checks, audit logs, and zero-PII service boundaries so an agent never exceeds the rights of the person invoking it.
- **Keep ownership and cost under control** through self-hostable, lean infrastructure instead of sprawling SaaS subscriptions and runaway cloud bills.
- **Maintain reliability across the stack** — observability, backups, fast CVE patching, and clean separation between deterministic backend jobs and LLM orchestration.

This role does not always sit on the company payroll full time. Many mid-sized companies will pair one internal AI lead with external specialists, agencies, or independent architects who bring battle-tested blueprints from other industries. That is exactly where I see my own future — and why I am building [mstack](/articles/why-mstack-is-single-tenant-rust) and Headcode CMS in the open.

> Decision makers set direction. Domain experts hold reality. AI infrastructure experts make it safe for agents to connect the two.

## Why hierarchies flatten so quickly

Middle layers exist largely to translate between people and rigid software: turning executive questions into tickets, copying numbers between dashboards, checking whether a form was filled out in the right order. When agents handle the translation and domain experts review the exceptions, organizations need far fewer layers between strategy and execution.

The transition will not happen overnight, and legacy systems will not vanish in a quarter. Companies that start now — putting one real system behind a clean MCP server, pairing one domain expert with an agent workflow, and measuring the result — will feel the difference long before the rest of their industry finishes debating AI strategy decks.

---

If you want to see what that infrastructure layer looks like in practice, read [Traditional web apps are fading behind MCP](/articles/software-is-moving-behind-mcp) or dig into the Rust stack behind [mstack](/articles/why-mstack-is-single-tenant-rust).`,
      },
    },
  ],
}

const insideMstackArticle = {
  slug: 'articles/why-mstack-is-single-tenant-rust',
  sections: [
    {
      name: articleMeta.name,
      data: {
        title: 'One binary, one database file, 8 MB of RAM: why I built mstack',
        description:
          'Why Headcode v4 dropped shared Postgres clusters for single-tenant Rust MCP services with embedded Turso, copy-own-adapt modules, and Uncloud.',
        headline: 'One binary, one *database* file, 8 MB of RAM',
        excerpt:
          'Why Headcode v4 dropped shared Postgres clusters for single-tenant Rust MCP services with embedded Turso, copy-own-adapt modules, and Uncloud.',
        summary:
          'Headcode CMS v4 moved onto mstack: a single-tenant Rust MCP stack using rmcp, embedded Turso, zero-PII Better Auth, and Uncloud. Services boot in ~14 ms, idle at ~7–8 MiB of RAM, and let one €4 ARM server host 100+ isolated internal MCP backends.',
        cover: 'Inside *mstack*',
        tag: 'mstack',
        author: 'markus-tripp',
        publishedAt: Date.parse('2026-11-27T12:00:00Z'),
        readingTime: '7',
        featured: false,
      },
    },
    {
      name: text.name,
      data: {
        content: `When I built version 3 of Headcode CMS, I followed the architecture almost every SaaS engineer reaches for by default: one multi-tenant Rust backend sitting in front of a shared Postgres database, every route scoped with \`/p/<project>/mcp\`, every query filtered by a project ID. It worked. It also carried weight I kept questioning.

For version 4, I stripped the stack down to the simplest thing that could possibly scale — and extracted the foundation into [mstack](${mstackRepoUrl}), an open-source Rust MCP kit. One binary, one embedded Turso database file, roughly 8 MB of RAM, and a ~14 ms boot time. Here is why single-tenant beats shared clusters for agent backends.

## The hidden tax of multi-tenant MCP servers

A shared Postgres cluster sounds neat on paper until you operate real internal services for companies and agencies:

- **Blast radius in every query.** Forget one \`WHERE project_id = ?\` clause and tenant A reads tenant B's data. When AI agents generate queries and call tools all day, structural isolation beats discipline.
- **Network hops and cold starts.** Even a fast Rust function waits on database handshakes and region latency. In our v3 tests, putting functions in one region and Postgres in another pushed a single MCP call to around a second.
- **Heavy orchestration overhead.** Kubernetes or full PaaS stacks easily burn 1–2 GB of RAM before your first service answers a single request.

Most internal MCP services — a CMS, a supplier lookup tool, an invoicing bridge, a reporting service — do not have 100 tables or 100 million rows. Treating every one of them like a hyperscale multi-tenant cluster is classic over-engineering.

## What single-tenant on mstack looks like

In \`mstack\`, every service or website gets its own tiny container and its own embedded \`turso 0.9\` database file — the Rust rewrite of SQLite with MVCC (\`BEGIN CONCURRENT\`) and online \`VACUUM INTO\` snapshots. There is no \`tenant_id\`, no \`project_id\`, and no external database cluster to wire up. Routes are simply \`/mcp\` and \`/health\`.

What that delivers in production:

- **~14 ms startup**, including running schema migrations.
- **~7–8 MiB of RAM** per running service.
- **~70 MiB total overhead** for Uncloud (Caddy HTTPS + WireGuard mesh) on the host.
- **100+ isolated internal MCP services** comfortably fitting on a single €4 ARM64 server.

Backups stop being cluster surgery: run an online \`VACUUM INTO\` snapshot and push the encrypted file with \`restic\` to S3. Need to move a busy service to a bigger server? Move one container and one \`.db\` file across the Uncloud WireGuard mesh with zero DNS propagation wait.

## Copy, own, adapt — the shadcn/ui model for backends

I do not want \`mstack\` to become a black-box framework crate that traps you behind clever traits and macros. I prefer the philosophy popularized by \`shadcn/ui\`: plain, readable code you own directly in your repository.

\`mstack\` ships small Rust modules in a registry (\`mcp.rs\`, \`auth.rs\`, \`db.rs\`, \`events.rs\`, \`members.rs\`, \`skills.rs\`, \`storage.rs\`). When your coding agent scaffolds a new service, it copies those files straight into \`src/kit/\` and records their versions in \`mstack.json\`.

- Plain functions and structs — add a trait only when a second implementation exists.
- No repository abstraction layer; SQL sits right next to the handler that uses it.
- No \`unwrap()\` or \`expect()\` on request paths.
- Built on \`rmcp 3.11\`, the official Rust SDK for MCP, including built-in MCP Skills (\`skills-fs\`) with SHA-256 verification.

Because coding agents can read every line of \`src/kit/\` without digging into hidden crates, they debug faster and over-engineer far less.

## Zero-PII auth and a clean workflow boundary

Authentication stays out of the individual services. One shared Better Auth instance (\`services/auth\`) handles magic links, OAuth 2.1, dynamic client registration, and SSO when needed. Every \`mstack\` service verifies short-lived RFC 9068 JWTs via multi-issuer JWKS and stores only the opaque \`sub\` ID — never email addresses or user profiles.

We also drew a hard boundary for background work: deterministic, service-local jobs (bulk imports, exports, backups, re-indexing) belong inside the MCP service as **MCP Tasks** backed by its own Turso database. Cross-service or LLM-driven workflows belong outside, in the calling agent or orchestrator, triggered via HMAC-signed webhooks from the service's transactional outbox table.

> Always pick the simplest architecture that scales. One binary and one database file per service eliminate whole categories of operational and security failure.

## The honest trade-offs

Single-tenant embedded databases are not magic. They make two explicit trade-offs:

- **1–2 seconds of container swap on deploys.** A single-writer embedded DB uses stop-first restarts (\`SIGTERM\` + ~14 ms boot). For cached frontends like Next.js, visitors never notice; for hard zero-millisecond write streams, you would pick a different database.
- **Not for massive single-service datasets.** If one service genuinely needs 100+ tables, 100 million rows, or Postgres-specific extensions, use Postgres. For the other 90% of internal MCP backends, an embedded file wins on speed, isolation, and cost.

---

Headcode CMS is the first full production app built on \`mstack\`. Explore the [mstack repository on GitHub](${mstackRepoUrl}) or follow [Install Headcode in five minutes](/articles/install-headcode).`,
      },
    },
  ],
}

const behindMcpArticle = {
  slug: 'articles/software-is-moving-behind-mcp',
  sections: [
    {
      name: articleMeta.name,
      data: {
        title: 'Traditional web apps are fading behind MCP',
        description:
          'Most business software exists as forms and dashboards only because humans had to click through it. As agents take over the interface, self-hosted MCP backends and access control become the real product.',
        headline: 'Web apps are fading behind *MCP*',
        excerpt:
          'Most business software exists as forms and dashboards only because humans had to click through it. As agents take over the interface, self-hosted MCP backends and access control become the real product.',
        summary:
          'Over the next few years, a large share of internal and SaaS web apps will dissolve into chat and agent interfaces like Claude, ChatGPT, and Slack. What stays valuable is the data and action layer underneath.',
        cover: 'Behind *MCP*',
        tag: 'infrastructure',
        author: 'markus-tripp',
        publishedAt: Date.parse('2026-11-26T12:00:00Z'),
        readingTime: '6',
        featured: false,
      },
    },
    {
      name: text.name,
      data: {
        content: `Most business web applications exist for one reason: humans needed forms, filters, and dashboards to read and write a database. Think about how much engineering time goes into building table pagination, modal dialogs, CSV export buttons, and role-specific views that three people open once a month.

Over the next few years, a large portion of that software will be rewritten — not as prettier web dashboards, but as fast, secure backend services exposed over MCP and CLIs. The user interface is moving into the agent surfaces people already live in.

## Why the dashboard stops being the default

Look at how someone actually analyzes numbers today when an AI client is connected to real company data. Instead of clicking through five screens in an ERP or analytics portal, they ask Claude, ChatGPT, Slack, or a custom bot: compare Q3 margins by supplier, flag orders delayed more than four days, and plot the trend.

The assistant calls the underlying MCP tools, pulls live structured data, and renders an interactive bar chart or diagram on the fly — tailored to the exact question asked ten seconds ago. Nobody filed a frontend ticket. Nobody waited for a sprint review.

Human web UIs will not vanish overnight. Public websites, e-commerce storefronts, and focused editorial views like Headcode's \`/admin\` still matter whenever a person wants to scan visually or review a preview. What fades away is the sprawling forest of repetitive CRUD screens built purely as wrappers around internal data.

## What becomes the real moat underneath

When the frontend thins out, the backend stops being an afterthought. Every shortcut teams used to hide behind a slow admin UI suddenly sits directly in front of autonomous agents. Five properties become non-negotiable:

- **Self-control and own data.** Companies will not hand core operational records to ten closed SaaS black boxes once agents need cross-system context. Self-hosting and clean data ownership move from nice-to-have to strategic requirement.
- **Short-lived tokens and OAuth 2.1.** Pasting long-lived admin API keys into agent config files is a breach waiting to happen. Clients must authenticate as real users via OAuth 2.1 with scoped, short-lived tokens.
- **Strict, per-call access control.** Every tool call has to verify who is asking and what they are allowed to touch — enforced inside the backend, never trusted to a prompt.
- **Schema validation on every write.** Agents are fast and confident, even when they misread a field. Validating every payload against a strict schema keeps bad data out before it commits.
- **Low latency and tiny footprint.** An agent workflow might make ten or twenty tool calls in a single turn. Millisecond response times and single-digit megabytes of RAM change what feels instantaneous.

## MCP and CLI: two doors to the same capabilities

You do not have to force every problem through one protocol. In practice, two interfaces cover almost every agentic workflow:

- **CLIs** shine on local machines and developer or ops tasks — running git, deploying containers with Uncloud (\`uc\`), provisioning servers with \`hcloud\`, or triggering builds.
- **MCP servers** shine whenever remote, multi-user, browser, or chat clients (Claude, ChatGPT, Slack, OpenCode, or orchestrators) need typed tool discovery, OAuth 2.1 sign-in, and built-in skills without shell access.

Headcode CMS uses both: a Rust CLI for bootstrapping schemas, seeds, and invites on the server, and a Streamable HTTP MCP server with 23 tools and built-in skills for everyday editorial and agent work.

> Traditional apps put the logic behind buttons. Agent-native systems put the logic behind typed tools and clear permissions — and let the interface adapt to the question.

## Start with one real service

Rewriting everything at once is how enterprise modernization projects stall for three years. The pragmatic way is the opposite: pick one high-friction surface — your website content, a catalog sync, or an internal reporting store — wrap it in a small, self-hosted MCP backend with proper OAuth 2.1, and connect one real team member's AI client.

Once a domain expert watches an agent answer a real business question in seconds without touching a legacy dashboard, the roadmap writes itself.

---

See this architecture running live on our [read-only Headcode demo](/articles/try-the-demo), or read how this shift reshapes organizations in [The three roles every company will need](/articles/three-roles-in-an-ai-company).`,
      },
    },
  ],
}

const whichCmsArticle = {
  slug: 'articles/which-cms',
  sections: [
    {
      name: articleMeta.name,
      data: {
        title: 'No CMS, a simple CMS or an enterprise platform?',
        description:
          'With AI, not every website needs a CMS. How to tell honestly whether your site needs no CMS, Headcode, or an enterprise content platform.',
        headline: 'No CMS, a *simple* CMS or an enterprise platform?',
        excerpt:
          'With AI, not every website needs a CMS. How to tell what yours needs, and when to move up a level.',
        summary:
          'Coding agents made code-only websites viable again. A three-question test for choosing honestly between no CMS, Headcode, and an enterprise content platform.',
        cover: 'Which *CMS?*',
        tag: 'perspectives',
        author: 'markus-tripp',
        publishedAt: Date.parse('2026-11-25T12:00:00Z'),
        readingTime: '6',
        featured: false,
      },
    },
    {
      name: text.name,
      data: {
        content: `For twenty years, I helped publishers and brands choose and customize content platforms. The question was always *which* CMS. Nobody asked *whether*. A website without a CMS meant a developer for every comma.

AI changed that. A coding agent edits a website as easily as it builds one. So today there are three honest answers, not one: no CMS, a simple CMS, or an enterprise platform. Here is how I tell them apart.

## No CMS: the agent maintains the site

You prompted your website, and you keep prompting it. A new opening time, a new project in the portfolio, a price change: you ask your coding agent, it changes the code, and the change is deployed. The content lives in the code, and that is fine.

This works well when:

- one person changes the site, and that person works with a coding agent anyway
- content changes a few times a month, not every day
- a landing page, a portfolio, an event or a personal site, not a publication

Don't add a CMS just because websites used to have one. Fewer moving parts means fewer things that break.

## A simple CMS: when more people and agents edit

The signs that you have outgrown "no CMS" are easy to spot:

- Someone on your team should change text, and they don't use a coding agent.
- Every typo fix is a commit and a deploy, and after a few weeks nobody knows which version is live.
- You want to look at changes before visitors do, or send a preview to a client.
- Several agents and people edit at the same time.
- You publish articles every week, with images, authors and search descriptions.

This is where Headcode fits. Content leaves the code and goes into an embedded Turso database, with typed sections defined in your repo. Your team edits in a small admin, your agents edit the same draft over MCP, and you publish once. Pages, articles, images, SEO, a few editors. No more, on purpose.

Headcode runs on the stack you already own: plain Next.js for the site, one single-tenant Rust binary on \`mstack\` underneath. It is MIT open source and runs on your laptop, on Uncloud + Vercel, or 100% self-hosted.

> Pick the simplest setup that solves the problem. You can always add more later. Taking complexity out again is much harder.

## An enterprise platform: when the organization is the hard part

I built these platforms for most of my career, and they are worth their price when you need them. You need one when the content is not the hard part, but the organization around it:

- approval chains with legal, brand and regional teams
- dozens of editors, many languages and translation workflows
- content that also goes to print, apps and partner channels
- a hundred integrations into commerce, CRM and marketing tools
- audits, compliance and contracts with service levels

If that sounds like your company, a simple CMS will frustrate you within months. Talk to people who build enterprise platforms. I'm happy to tell you if you are one of them.

## Three questions to decide

1. **Who changes the content?** Only you with your agent: no CMS. A small team and its agents: a simple CMS. Departments with their own rules: enterprise.
2. **How often?** A few times a month is fine in code. Every week, with people who are not developers, needs a draft and a publish button.
3. **What happens if a wrong change goes live?** If the answer is "I fix it in a minute", keep it simple. If the answer is "a lawyer calls", you need approvals.

---

Most websites I see today are in the first two groups. If yours has just moved from the first to the second, [install Headcode in five minutes](/articles/install-headcode) or explore the [features](/features).`,
      },
    },
  ],
}

export const seedEntries = [
  { slug: 'home', sections: defaultHomeSections },
  { slug: 'llms', sections: [defaultLlmsTxt] },
  tryTheDemoArticle,
  installHeadcodeArticle,
  threeRolesArticle,
  insideMstackArticle,
  behindMcpArticle,
  whichCmsArticle,
]
