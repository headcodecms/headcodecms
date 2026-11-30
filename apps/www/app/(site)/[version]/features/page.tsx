import type { Metadata } from 'next'

import { OwnershipVisual, RolesVisual } from '@/components/features/visuals'
import {
  AgentsVisual,
  EuComplianceVisual,
  PublishVisual,
  RustVisual,
} from '@/components/home/feature-visuals'
import { Scope } from '@/components/home/scope'
import { ImageText } from '@/components/image-text'
import { PageHeader } from '@/components/page-header'
import { mstackRepoUrl, rmcpRepoUrl } from '@/lib/docs'

export const metadata: Metadata = {
  title: 'Features · Headcode CMS',
  description:
    'The Rust MCP architecture behind Headcode CMS and mstack: rmcp with Skills over MCP, OAuth 2.1 via Better Auth, EU compliance, and open-source economics.',
}

const features = [
  {
    id: 'mstack',
    tagline: 'mstack Rust core',
    title: (
      <>
        Secure, fast, scalable, in <em>8 MB</em> of RAM.
      </>
    ),
    image: <RustVisual />,
    problem:
      'Multi-tenant SaaS stacks and shared Postgres clusters add heavy operational overhead, latency, and blast radius before you even connect an agent.',
    solution: (
      <>
        Headcode CMS runs on{' '}
        <a
          href={mstackRepoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4"
        >
          mstack
        </a>
        : a single-tenant Rust binary with embedded Turso (~14 ms boot, ~7–8 MiB
        RAM). Every site or internal MCP service gets its own container and
        database file, showing what mstack and mstack-hub make possible for
        companies.
      </>
    ),
    example:
      'One ~€6/month German ARM64 server runs dozens of isolated Headcode sites and internal MCP backends side by side.',
  },
  {
    id: 'rmcp',
    tagline: 'rmcp & Skills over MCP',
    title: (
      <>
        Built on <em>rmcp</em>, with Skills over MCP.
      </>
    ),
    image: <AgentsVisual />,
    problem:
      'Agents struggle with ad-hoc REST wrappers and undocumented endpoints. Without clear tool schemas and playbooks, they guess and break workflows.',
    solution: (
      <>
        The backend uses{' '}
        <a
          href={rmcpRepoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4"
        >
          rmcp
        </a>
        , the official Rust SDK for MCP (the protocol from Anthropic), exposing
        23 typed tools and built-in MCP Skills (<code>skills-fs</code>) with
        SHA-256 verification. On the web side, every page also serves clean
        Markdown (<code>?md</code>) and <code>/llms.txt</code>.
      </>
    ),
    example:
      'Connect OpenCode, Claude, or ChatGPT once: the server delivers both the Zod-generated content schema and the exact editorial skill automatically.',
  },
  {
    id: 'auth',
    tagline: 'OAuth 2.1 via Better Auth',
    title: (
      <>
        Short-lived tokens. <em>No</em> personal data in backends.
      </>
    ),
    image: <RolesVisual />,
    problem:
      'Static admin API keys and duplicated email tables turn every internal service into a GDPR liability and a security target.',
    solution:
      'Authentication runs in a shared Better Auth server supporting magic links and OAuth 2.1 with dynamic client registration. Every Rust backend verifies short-lived tokens itself via JWKS, stores only an anonymous user ID (no emails or profiles), and grants roles through hashed one-time invite links.',
    example:
      "An editor connects Claude over OAuth 2.1. The agent inherits that editor's exact permissions; revoke access once and every agent session stops immediately.",
  },
  {
    id: 'eu-compliance',
    tagline: 'EU-compliant & self-hosted',
    title: (
      <>
        GDPR by architecture. <em>Own</em> hardware.
      </>
    ),
    image: <EuComplianceVisual />,
    problem:
      'Picking an EU region on a US cloud still leaves companies under US CLOUD Act jurisdiction and dependent on external SaaS pricing.',
    solution:
      'Headcode CMS and mstack follow GDPR data minimization and Privacy by Design from the data model up. Run on German Hetzner servers (Falkenstein / Nuremberg, ISO 27001) or entirely on your own Linux hardware, with encrypted VACUUM INTO backups and 5-layer agent patching.',
    example:
      'Run backend, auth, and standalone Next.js 100% on European or on-premises servers when zero US subprocessors are allowed.',
  },
  {
    id: 'publishing',
    tagline: 'Human + agent publishing',
    title: (
      <>
        One draft. <em>Human</em> approval.
      </>
    ),
    image: <PublishVisual />,
    problem:
      'When simple static sites are edited by multiple people and agents at once, every typo becomes a deploy and nobody knows what is live.',
    solution:
      'Headcode gives humans (/admin) and agents (/mcp) one shared draft validated against Zod schemas in Git. Review changes on a rotatable preview link, publish atomically with 10-snapshot rollback, and refresh cached Next.js pages via HMAC-signed webhooks.',
    example:
      'An agent drafts three articles via MCP. You check the preview URL, tweak a headline in /admin, and click Publish once.',
  },
  {
    id: 'open-source',
    tagline: 'Free & open source',
    title: (
      <>
        Every component is <em>yours</em>.
      </>
    ),
    image: <OwnershipVisual />,
    problem:
      'Proprietary CMS and agent platforms tax every editor seat, lock your data behind APIs, and raise prices once you depend on them.',
    solution: (
      <>
        Headcode CMS,{' '}
        <a
          href={mstackRepoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4"
        >
          mstack
        </a>
        , Turso, Better Auth, Next.js, and axum are MIT licensed;{' '}
        <a
          href={rmcpRepoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4"
        >
          rmcp
        </a>
        , Uncloud, and Caddy are Apache 2.0. Every component is free and
        permissively open source, and mstack copies plain, readable Rust files
        directly into your repo instead of hiding behind a black-box framework.
      </>
    ),
    example:
      '€0 license fees, €0 per editor, €0 per connected AI agent. You only pay for your own server.',
  },
]

export default function Page() {
  return (
    <>
      <PageHeader
        label="Features"
        title={
          <>
            What the <em>stack</em> gives you.
          </>
        }
        lead="Headcode CMS is a focused CMS for human-and-agent teams, and a live production showcase of what mstack and mstack-hub make possible for European companies."
      />

      {features.map((f, i) => (
        <ImageText
          key={f.id}
          id={f.id}
          theme={i % 2 ? 'theme-gray' : 'theme-white'}
          imageSide={i % 2 ? 'right' : 'left'}
          image={f.image}
          tagline={`${String(i + 1).padStart(2, '0')} · ${f.tagline}`}
          title={f.title}
          text={
            <>
              <p>{f.problem}</p>
              <p className="text-foreground">{f.solution}</p>
            </>
          }
          allFeatures={false}
        >
          <figure className="flex flex-col gap-1.5 border-l-2 border-blue pl-4">
            <figcaption className="type-label text-muted-foreground">
              In practice
            </figcaption>
            <p className="type-body">{f.example}</p>
          </figure>
        </ImageText>
      ))}

      <Scope />
    </>
  )
}
