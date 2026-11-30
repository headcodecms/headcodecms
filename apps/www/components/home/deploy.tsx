import Link from 'next/link'

import { SectionHead } from '@/components/section-head'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// Hosting overview: 100% self-hosted in Europe / on own hardware as the preferred option,
// plus an optional hybrid split with Vercel for public frontend caching.
const options = [
  {
    n: '01',
    label: 'Preferred · 100% EU / Sovereign',
    title: 'Self-hosted on your own servers',
    text: 'Run the Rust backend, Better Auth, and standalone Next.js on your own Linux servers or hardware. We run it on German Hetzner servers (~€6/month) managed via the hcloud CLI and Uncloud. Nothing leaves your infrastructure.',
    cta: 'Self-hosting guide',
    href: '/docs/install/self-hosted',
    highlight: true,
  },
  {
    n: '02',
    label: 'Optional hybrid',
    title: 'EU backend + Vercel frontend',
    text: 'Keep the Rust MCP backend, embedded Turso, and Better Auth on your European server, and serve cached public Next.js pages globally on Vercel with Image Optimization and instant webhook refresh.',
    cta: 'Uncloud & Vercel guide',
    href: '/docs/install/vercel',
    highlight: false,
  },
]

export function Deploy() {
  return (
    <section id="deploy" className="theme-black section-y">
      <div className="container-page flex flex-col gap-[var(--section-block)]">
        <SectionHead
          label="Hosting"
          title={
            <>
              Self-hosted first. <em>Your</em> choice of frontend.
            </>
          }
        >
          <p className="type-lead max-w-[40rem] text-muted-foreground">
            One Rust binary and one embedded Turso file. No Kubernetes, no
            Postgres cluster, and every component is free and open source (MIT
            and Apache 2.0).
          </p>
        </SectionHead>

        <div className="grid gap-4 md:grid-cols-2">
          {options.map((o) => (
            <article
              key={o.title}
              className={cn(
                'flex flex-col gap-6 rounded-lg p-6 sm:p-10',
                o.highlight ? 'theme-white' : 'border',
              )}
            >
              <div className="flex items-center justify-between font-mono text-xs text-muted-foreground">
                <span>{o.n}</span>
                <span>{o.label}</span>
              </div>
              <div className="flex flex-col gap-3">
                <h3 className="type-h3">{o.title}</h3>
                <p className="type-body text-muted-foreground">{o.text}</p>
              </div>
              <Link
                href={o.href}
                className={cn(
                  buttonVariants({
                    variant: o.highlight ? 'default' : 'outline',
                  }),
                  'mt-auto h-12 justify-between rounded-none px-5 text-sm',
                )}
              >
                <span>{o.cta}</span>
                <span aria-hidden>→</span>
              </Link>
            </article>
          ))}
        </div>

        <p className="max-w-[48rem] text-sm leading-relaxed text-muted-foreground">
          I chose Vercel for my own public frontend websites because it offers
          outstanding infrastructure for frontend delivery, caching, and image
          optimization. The site is plain Next.js with no lock-in, so you can
          run it on any other host or on your own server just as easily.
        </p>
      </div>
    </section>
  )
}
