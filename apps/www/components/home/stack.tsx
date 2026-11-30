import { SectionHead } from '@/components/section-head'
import { mstackRepoUrl, rmcpRepoUrl } from '@/lib/docs'

const pillars = [
  {
    title: 'Rust backend on mstack',
    text: (
      <>
        Single-tenant Rust binary built on{' '}
        <a
          href={mstackRepoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-foreground underline underline-offset-4"
        >
          mstack
        </a>{' '}
        with embedded Turso (~8 MB RAM, ~14 ms boot). Secure, fast, and
        scalable: run 100+ isolated internal MCP services on one small server,
        with no Kubernetes and no Postgres cluster.
      </>
    ),
  },
  {
    title: 'Official rmcp & Skills over MCP',
    text: (
      <>
        Built on{' '}
        <a
          href={rmcpRepoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-foreground underline underline-offset-4"
        >
          rmcp
        </a>
        , the official Rust SDK for MCP (the protocol from Anthropic), using
        modern MCP features including 23 typed tools and built-in Skills over
        MCP served straight from the backend.
      </>
    ),
  },
  {
    title: 'OAuth 2.1 via Better Auth',
    text: "Secured by Better Auth with OAuth 2.1 and short-lived tokens. Every Rust backend verifies tokens itself, stores no personal data (no emails or user profiles), and enforces the signed-in user's exact permissions on every tool call.",
  },
  {
    title: 'EU-compliant on your own hardware',
    text: 'Built in Europe to follow GDPR by design. Runs on German Hetzner servers for around €6 a month or entirely on your own Linux hardware. Every component is free and open source (MIT and Apache 2.0).',
  },
]

export function Stack() {
  return (
    <section id="architecture" className="theme-white section-y">
      <div className="container-page flex flex-col gap-[var(--section-block)]">
        <SectionHead
          label="The architecture"
          title={
            <>
              A real CMS, and a live showcase for <em>mstack</em>.
            </>
          }
        >
          <p className="type-lead max-w-[44rem] text-muted-foreground">
            Headcode CMS runs on the open-source Rust MCP stack{' '}
            <a
              href={mstackRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground underline underline-offset-4"
            >
              mstack
            </a>
            , showing what mstack and mstack-hub make possible for companies.
          </p>
        </SectionHead>
        <div className="grid border-t md:grid-cols-12">
          <div className="hidden md:col-span-3 md:block" />
          <div className="grid gap-10 pt-10 md:col-span-9 md:grid-cols-2">
            {pillars.map((p, i) => (
              <div key={p.title} className="flex flex-col gap-3">
                <span className="font-mono text-sm text-muted-foreground">
                  0{i + 1}
                </span>
                <h3 className="type-h3">{p.title}</h3>
                <p className="type-body text-muted-foreground">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
