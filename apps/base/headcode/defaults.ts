import {
  blogMeta,
  code,
  footer,
  header,
  hero,
  image,
  imageText,
  llmsTxt,
  logos,
  plans,
  snippet,
  text,
} from './sections.ts'

export const defaultHeader = {
  name: header.name,
  data: {
    brand: 'Headcode',
    navigation: [
      {
        navItem: {
          title: 'Blog',
          url: '/blog',
          openInNewWindow: false,
        },
      },
      {
        navItem: {
          title: 'Docs',
          url: '/docs',
          openInNewWindow: false,
        },
      },
      {
        navItem: {
          title: 'Pricing',
          url: '/pricing',
          openInNewWindow: false,
        },
      },
    ],
    primaryLink: {
      title: 'Admin',
      url: '/admin',
      openInNewWindow: false,
    },
  },
}

export const defaultFooter = {
  name: footer.name,
  data: {
    brand: 'Headcode',
    description:
      'Single-tenant Rust MCP CMS built on mstack. Model sections in TypeScript, let agents draft through MCP, and publish to Next.js without a redeploy.',
    navigation: [
      {
        navItem: {
          title: 'Blog',
          url: '/blog',
          openInNewWindow: false,
        },
      },
      {
        navItem: {
          title: 'Docs',
          url: '/docs',
          openInNewWindow: false,
        },
      },
      {
        navItem: {
          title: 'Pricing',
          url: '/pricing',
          openInNewWindow: false,
        },
      },
      {
        navItem: {
          title: 'Contact',
          url: '/pages/contact',
          openInNewWindow: false,
        },
      },
    ],
    copyright: '(c) 2026 Headcode CMS. MIT licensed.',
  },
}

export const defaultMeta = {
  name: 'meta',
  data: {
    title: 'Headcode CMS v4 - Agentic Web CMS',
    description:
      'Single-tenant Rust MCP CMS built on mstack with PostgreSQL, OAuth 2.1, zero-PII invites, and a Next.js frontend with draft preview and instant revalidation.',
  },
}

export const defaultHero = {
  name: hero.name,
  data: {
    eyebrow: 'Version 4 · Built on mstack',
    eyebrowIcon: 'zap',
    title: 'Agentic Web CMS',
    description:
      'Turn a Next.js site into a real CMS. Agents draft content through MCP, editors review in a clean admin UI, and publishing updates your live site without a deployment.',
    primaryButton: {
      title: 'Getting Started',
      url: '/docs',
      openInNewWindow: false,
    },
    secondaryButton: {
      title: 'Open Admin',
      url: '/admin',
      openInNewWindow: false,
    },
  },
}

export const defaultLogos = {
  name: logos.name,
  data: {
    eyebrow: 'Built with',
    items: [
      { name: 'Rust', iconPath: '' },
      { name: 'PostgreSQL', iconPath: '' },
      { name: 'MCP', iconPath: '' },
      { name: 'Next.js', iconPath: '' },
      { name: 'Vercel', iconPath: '' },
      { name: 'shadcn/ui', iconPath: '' },
    ],
  },
}

export const defaultImage = {
  name: image.name,
  data: {
    image: null,
    alt: '',
    caption: '',
  },
}

export const defaultImageTexts = [
  {
    name: imageText.name,
    data: {
      eyebrow: 'Schema as code',
      title: 'Typed sections in your repo',
      description:
        'Define sections, globals, and collections with Zod field helpers in headcode/sections.ts. Export JSON Schema with pnpm schema so every draft is validated before it lands.',
      image: null,
      reversed: false,
      action: {
        title: 'Read the docs',
        url: '/docs',
        openInNewWindow: false,
      },
    },
  },
  {
    name: imageText.name,
    data: {
      eyebrow: 'Agent-native MCP',
      title: '22 MCP tools and built-in skills',
      description:
        'The Rust backend exposes a Streamable HTTP MCP server with editorial, publish, and admin skills so OpenCode, Claude, or ChatGPT can draft and verify changes safely.',
      image: null,
      reversed: true,
      action: {
        title: 'Connect an agent',
        url: '/docs',
        openInNewWindow: false,
      },
    },
  },
  {
    name: imageText.name,
    data: {
      eyebrow: 'Draft and review',
      title: 'Agents draft, humans publish',
      description:
        'Every edit writes to draft first. Inspect unpublished changes on your running Next.js site with a rotatable preview link, review the diff, or roll back any snapshot in one click.',
      image: null,
      reversed: false,
      action: {
        title: 'Open admin',
        url: '/admin',
        openInNewWindow: false,
      },
    },
  },
  {
    name: imageText.name,
    data: {
      eyebrow: 'Zero-PII auth',
      title: 'OAuth 2.1 and one-time invites',
      description:
        'The CMS stores no emails or user profiles. Callers authenticate via multi-issuer JWKS (iss, sub) through Better Auth, and editors join using hashed one-time invite links.',
      image: null,
      reversed: true,
      action: {
        title: 'Explore architecture',
        url: '/docs',
        openInNewWindow: false,
      },
    },
  },
  {
    name: imageText.name,
    data: {
      eyebrow: 'Self-hosted & lean',
      title: 'One Rust binary, PostgreSQL',
      description:
        'Runs on your own server with PostgreSQL for content and a local /media volume for uploads. Next.js caches live pages on Vercel and refreshes via signed webhooks.',
      image: null,
      reversed: false,
      action: {
        title: 'See demo pricing',
        url: '/pricing',
        openInNewWindow: false,
      },
    },
  },
]

export const defaultHomeText = {
  name: text.name,
  data: {
    content: `## Why Headcode v4?

Most content platforms were built for humans clicking through dashboards, or they pull in a heavy multi-tenant SaaS stack just to edit a website.

Headcode v4 is a single-tenant Rust MCP backend built on \`mstack\` paired with a plain Next.js frontend. Your schema lives in Git, agents and editors share the same draft-and-publish workflow, and a copy change never requires a redeploy.

### What you get on day one

- **Typed Zod schemas** in \`headcode/sections.ts\` compiled to JSON Schema for backend validation.
- **Streamable HTTP MCP server** (\`rmcp\`) with 22 tools, built-in editorial/publish/admin skills, and OAuth 2.1.
- **PostgreSQL + local media**, paired with Next.js \`'use cache'\`, Vercel Image Optimization, and signed webhook revalidation.
- **Zero-PII membership** using verified \`(iss, sub)\` identities and hashed one-time invite tokens.

> Agents draft structured content through MCP. People review the live preview and click publish.

Ready to try it? [Open the admin](/admin) or follow the [v4 documentation](/docs).`,
  },
}

export const defaultLlmsTxt = {
  name: llmsTxt.name,
  data: {
    content: `# Headcode CMS v4

> Headcode CMS v4 is a single-tenant Rust MCP content backend built on mstack (PostgreSQL, local /media, Better Auth OAuth 2.1, zero-PII invites) paired with a plain Next.js frontend.

## Summary

Headcode CMS provides Zod-typed website sections, draft/live snapshots with rollback, signed Next.js cache revalidation, a human admin UI, and a Streamable HTTP MCP server with 22 tools and built-in skills for authenticated AI clients.

## Key Links

- [Homepage](/?md): Overview of Headcode CMS v4.
- [Documentation](/docs?md): Local setup, schema workflow, MCP auth, and self-hosting guide.
- [Pricing (Demo)](/pricing?md): Demo pricing table showcasing the starter theme plans section.
- [Blog](/blog): Articles and engineering notes.

## Editing & Operations

- [Admin](/admin): Human content, media, publish, and zero-PII team invite UI.
- MCP Endpoint: Connect any OAuth 2.1 MCP client to your backend \`/mcp\` endpoint.`,
  },
}

export const defaultPricingMeta = {
  name: 'meta',
  data: {
    title: 'Demo Pricing - Headcode CMS',
    description:
      'Demo pricing table showcasing the reusable Pricing Plans section in the Headcode CMS starter theme. Headcode CMS itself is MIT open source and free to self-host.',
  },
}

export const defaultPricingHero = {
  name: hero.name,
  data: {
    eyebrow: 'Demo Pricing Table',
    eyebrowIcon: 'sparkles',
    title: 'Simple, predictable pricing',
    description:
      'This page is a demo of the reusable Pricing Plans section in the Headcode starter theme. Headcode CMS itself is MIT-licensed open source and free to self-host.',
    primaryButton: {
      title: 'Self-host for free',
      url: '/docs',
      openInNewWindow: false,
    },
    secondaryButton: {
      title: 'Edit in admin',
      url: '/admin',
      openInNewWindow: false,
    },
  },
}

export const defaultPlans = {
  name: plans.name,
  data: {
    plans: [
      {
        name: 'Starter',
        price: '$0',
        cadence: 'demo tier · forever',
        description:
          'Example free tier card showing how a starter plan renders in the Headcode theme.',
        features: [
          { feature: '1 site instance' },
          { feature: 'Up to 3 editors' },
          { feature: 'Draft & live preview' },
          { feature: 'MCP server included' },
          { feature: 'Community support' },
        ],
        cta: {
          title: 'Start for free',
          url: '/docs',
          openInNewWindow: false,
        },
        featured: false,
      },
      {
        name: 'Team',
        price: '$29',
        cadence: 'demo tier · per month',
        description:
          'Example featured plan card highlighting a recommended option for growing teams.',
        features: [
          { feature: 'Unlimited entries & media' },
          { feature: 'Unlimited editors & agents' },
          { feature: 'Snapshot history & rollback' },
          { feature: 'Signed webhook revalidation' },
          { feature: 'Priority support' },
        ],
        cta: {
          title: 'Edit this section',
          url: '/admin',
          openInNewWindow: false,
        },
        featured: true,
      },
      {
        name: 'Enterprise',
        price: 'Custom',
        cadence: 'demo tier · annual',
        description:
          'Example enterprise card for custom SLAs, dedicated infrastructure, or agency retainers.',
        features: [
          { feature: 'Everything in Team' },
          { feature: 'Custom OIDC / Better Auth issuer' },
          { feature: 'Self-hosted ARM64 deployment' },
          { feature: 'Audit log & backup automation' },
          { feature: 'Dedicated onboarding' },
        ],
        cta: {
          title: 'Contact us',
          url: '/pages/contact',
          openInNewWindow: false,
        },
        featured: false,
      },
    ],
    note: 'Demo pricing table — sample plans for your own site. Headcode CMS v4 itself is MIT-licensed open source and free to self-host.',
  },
}

export const defaultPricingText = {
  name: text.name,
  data: {
    content: `## About this demo pricing page

This page demonstrates the \`plans\` section from \`headcode/sections.ts\`. Replace the sample tiers above with your own product pricing via the [Admin UI](/admin) or by asking your MCP agent to draft new plans.

### Headcode CMS licensing

- **Is Headcode CMS free?** Yes. Headcode CMS v4 is MIT-licensed open source. You only pay for your own hosting (for example a small ARM64 server for the Rust backend and Vercel for the Next.js site).
- **Do AI agents cost extra?** No. Agents authenticate via OAuth 2.1 through your own Better Auth service and use the same role system as human editors.
- **How do I remove or edit this page?** Open \`/pricing\` in the [Admin UI](/admin) or ask your connected MCP client to update the \`pricing\` global.

Have questions? [Read the docs](/docs) or [get in touch](/pages/contact).`,
  },
}

export const defaultDocsMeta = {
  name: 'meta',
  data: {
    title: 'Documentation - Headcode CMS v4',
    description:
      'Run Headcode CMS v4 locally, generate your JSON Schema, connect an OAuth 2.1 MCP client, and deploy the Rust backend on Uncloud with Next.js on Vercel.',
  },
}

export const defaultDocsHero = {
  name: hero.name,
  data: {
    eyebrow: 'Docs · v4',
    eyebrowIcon: 'book-open',
    title: 'Documentation',
    description:
      'Run the Rust MCP backend and Next.js starter locally, define sections as Zod schemas, connect your agent over OAuth 2.1, and deploy to your own server.',
    primaryButton: {
      title: 'Quickstart',
      url: '#install',
      openInNewWindow: false,
    },
    secondaryButton: {
      title: 'Open admin',
      url: '/admin',
      openInNewWindow: false,
    },
  },
}

export const defaultDocs = [
  defaultDocsMeta,
  defaultDocsHero,
  {
    name: text.name,
    data: {
      content: `## Local quickstart

Headcode CMS v4 splits cleanly into two parts: a single-tenant Rust MCP backend (\`apps/backend\` on port \`3080\` with PostgreSQL) and a plain Next.js site (\`apps/base\` on port \`3082\`).

\`\`\`bash
git clone https://github.com/headcodecms/headcodecms.git
cd headcodecms
pnpm install
pnpm --dir apps/backend/web build
\`\`\`

Start PostgreSQL and run mstack Auth on \`localhost:3081\` with its own database. Export \`DATABASE_URL\` for the CMS in this terminal. Use a separate, writable PostgreSQL schema and enable MSTACK_ALLOW_DDL only for local development. Generate the JSON Schema and seed content from \`apps/base\`, load them into PostgreSQL, and mint your first zero-PII admin invite:

\`\`\`bash
pnpm --dir apps/base schema
cd apps/backend
cargo run -- --migrate
export MSTACK_ALLOW_DDL=1
cargo run -- schema ../base/headcode.schema.json
cargo run -- seed ../base/headcode.seed.json
cargo run -- invite create admin "Owner"
cd ../..
\`\`\`

After starting the site, open the printed \`/admin?invite=<token>\` link in your browser to sign in through Better Auth and claim the initial admin role.

### Signed live cache revalidation

When you publish in Headcode, the backend sends a signed \`POST\` request (\`x-mstack-signature\` and \`x-mstack-timestamp\`) to your Next.js site so cached pages refresh immediately:

\`\`\`bash
echo "HEADCODE_REVALIDATE_SECRET=$(openssl rand -hex 32)" >> apps/base/.env.local
cd apps/backend
HEADCODE_REVALIDATE_SECRET="$(grep ^HEADCODE_REVALIDATE_SECRET= ../base/.env.local | cut -d= -f2)" \\
  cargo run -- site http://localhost:3082/api/revalidate
cd ../..
pnpm dev
\`\`\``,
    },
  },
  {
    name: snippet.name,
    data: {
      title: 'Connect an MCP client',
      description:
        'Point any OAuth 2.1 MCP client at your backend /mcp endpoint. The server advertises Protected Resource Metadata so clients discover your Better Auth login flow automatically.',
      icon: 'network',
      tabs: [
        {
          value: 'opencode',
          label: 'OpenCode',
          command:
            'opencode mcp add --global headcode --url https://v4-api.headcodecms.com/mcp && opencode mcp auth headcode',
        },
        {
          value: 'claude',
          label: 'Claude Code',
          command:
            'claude mcp add --transport http headcode https://v4-api.headcodecms.com/mcp',
        },
        {
          value: 'smoke',
          label: 'Smoke test',
          command:
            'node apps/backend/scripts/smoke.mjs https://v4-api.headcodecms.com/mcp',
        },
      ],
    },
  },
  {
    name: snippet.name,
    data: {
      title: 'Self-host with Docker / Uncloud',
      description:
        'Deploy the Rust backend with persistent /data storage alongside a shared mstack-auth service, or enable the bundled auth profile for standalone setups.',
      icon: 'rocket',
      tabs: [
        {
          value: 'standalone',
          label: 'With bundled auth',
          command: 'docker compose --profile with-auth up -d',
        },
        {
          value: 'shared',
          label: 'Shared cluster auth',
          command: 'uc deploy -f compose.yaml',
        },
      ],
    },
  },
  {
    name: imageText.name,
    data: {
      eyebrow: 'Backend',
      title: 'Single-tenant Rust on mstack',
      description:
        'Built with axum, rmcp (with skills-fs), and SQLx for PostgreSQL. Media uploads are validated by magic bytes and served from a persistent local volume at /media.',
      image: null,
      reversed: false,
      action: {
        title: 'Read overview',
        url: '/',
        openInNewWindow: false,
      },
    },
  },
  {
    name: imageText.name,
    data: {
      eyebrow: 'Drafts and review',
      title: 'Snapshots, preview links, and rollback',
      description:
        'All edits modify draft state first. Share a rotatable preview token for live Next.js draft rendering, publish atomically into a versioned snapshot, or roll back anytime.',
      image: null,
      reversed: true,
      action: {
        title: 'Open admin',
        url: '/admin',
        openInNewWindow: false,
      },
    },
  },
  {
    name: imageText.name,
    data: {
      eyebrow: 'Frontend',
      title: 'Plain Next.js with instant revalidation',
      description:
        'Your site reads published content from /live with Next.js use cache and optimizes images from /media via Vercel Image Optimization. No vendor SDK lock-in.',
      image: null,
      reversed: false,
      action: {
        title: 'See demo pricing',
        url: '/pricing',
        openInNewWindow: false,
      },
    },
  },
  {
    name: code.name,
    data: {
      title: 'Model sections and collections in TypeScript',
      description:
        'Define reusable sections with Zod helpers in headcode/sections.ts and wire them into globals and collections in headcode/config.ts.',
      files: [
        {
          value: 'sections',
          filename: 'headcode/sections.ts',
          language: 'typescript',
          code: `import { LinkField, TextareaField, TextField } from './fields.ts'

export const hero = {
  name: 'hero',
  label: 'Hero',
  fields: {
    eyebrow: TextField({ label: 'Eyebrow' }),
    title: TextField({ label: 'Title' }),
    description: TextareaField({ label: 'Description' }),
    primaryButton: LinkField({ label: 'Primary Button' }),
  },
}`,
        },
        {
          value: 'config',
          filename: 'headcode/config.ts',
          language: 'typescript',
          code: `import { hero, meta, text } from './sections.ts'

export const headcodeConfig = {
  collections: [
    {
      slug: 'blog',
      sections: [meta, hero, text],
      defaults: [],
    },
  ],
  globals: [
    {
      slug: 'home',
      path: '/',
      sections: [meta, hero, text],
      defaults: [],
    },
  ],
}`,
        },
      ],
    },
  },
  {
    name: snippet.name,
    data: {
      title: 'Verify before shipping',
      description:
        'Run linting, typechecking, Rust tests, and the MCP smoke check before committing or deploying.',
      icon: 'check',
      tabs: [
        {
          value: 'workspace',
          label: 'Monorepo checks',
          command: 'pnpm lint && pnpm typecheck && pnpm test',
        },
        {
          value: 'backend',
          label: 'Rust checks',
          command:
            'cd apps/backend && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test',
        },
      ],
    },
  },
  {
    name: text.name,
    data: {
      content: `## Where to go from here

- Explore the [Admin UI](/admin) to edit drafts, upload media, publish snapshots, and create zero-PII team invites.
- Read the [Blog](/blog) for examples of collection entries.
- Check the [Demo Pricing](/pricing) page to see the reusable \`plans\` section in action.`,
    },
  },
]

export const defaultBlogMeta = {
  name: blogMeta.name,
  data: {
    title: 'Field notes from Headcode',
    description:
      'Engineering notes and guides on building agent-native websites with Headcode CMS v4, Rust MCP services, and Next.js.',
    summary:
      'Engineering notes and guides on building agent-native websites with Headcode CMS v4, Rust MCP services, and Next.js.',
    category: 'engineering',
    author: 'Headcode Team',
    publishedAt: Date.parse('2026-11-01T00:00:00Z'),
    featured: false,
    icon: 'newspaper',
  },
}

export const defaultBlogHero = {
  name: hero.name,
  data: {
    eyebrow: 'Blog',
    eyebrowIcon: 'newspaper',
    title: 'Field notes from Headcode',
    description:
      'Engineering notes and guides on building agent-native websites with Headcode CMS v4, Rust MCP services, and Next.js.',
    primaryButton: {
      title: 'Read article',
      url: '/blog',
      openInNewWindow: false,
    },
    secondaryButton: {
      title: 'View docs',
      url: '/docs',
      openInNewWindow: false,
    },
  },
}

export const defaultBlogText = {
  name: text.name,
  data: {
    content: `## Start writing

Use this space for the article body. Mix headings, paragraphs, lists, links, code, and quotes to match the public blog layout.`,
  },
}

export const defaultPageMeta = {
  name: 'meta',
  data: {
    title: 'General page - Headcode',
    description:
      'A general content page for about, legal, policy, and contact pages.',
  },
}

export const defaultPageHero = {
  name: hero.name,
  data: {
    eyebrow: '',
    eyebrowIcon: 'none',
    title: 'General page',
    description: 'A flexible page composed from reusable Headcode sections.',
    primaryButton: {
      title: 'Contact us',
      url: '/pages/contact',
      openInNewWindow: false,
    },
    secondaryButton: {
      title: 'Read docs',
      url: '/docs',
      openInNewWindow: false,
    },
  },
}

export const defaultPageText = {
  name: text.name,
  data: {
    content: `## Page content

Use rich text sections for about, legal, policy, and contact page copy.`,
  },
}
