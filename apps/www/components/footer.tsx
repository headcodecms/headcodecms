import Link from 'next/link'

import { demoUrl, mstackRepoUrl, repoUrl, rmcpRepoUrl } from '@/lib/docs'

const columns = [
  {
    title: 'Product',
    links: [
      { label: 'Features', href: '/features' },
      { label: 'Docs', href: '/docs' },
      { label: 'Live Demo', href: demoUrl, external: true },
      { label: 'Admin', href: '/admin' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'Articles', href: '/articles' },
      { label: 'Headcode on GitHub', href: repoUrl, external: true },
      { label: 'mstack & mstack-hub', href: 'https://mstack.mext.at', external: true },
      { label: 'mstack on GitHub', href: mstackRepoUrl, external: true },
      { label: 'mstack-hub on GitHub', href: 'https://github.com/markustripp/mstack-hub', external: true },
      { label: 'rmcp (Rust MCP SDK)', href: rmcpRepoUrl, external: true },
      { label: 'mext.at', href: 'https://mext.at', external: true },
      { label: 'llms.txt', href: '/llms.txt' },
    ],
  },
]

export function Footer() {
  return (
    <footer className="theme-black">
      <div className="container-page grid gap-12 py-16 md:grid-cols-12">
        <div className="flex flex-col gap-3 md:col-span-6">
          <Link href="/" className="text-xl font-semibold tracking-[-0.04em]">
            headcode
          </Link>
          <p className="text-sm text-muted-foreground">
            Open source (MIT). Runs on Headcode CMS &amp; mstack. Built in Austria.
          </p>
        </div>
        {columns.map((c) => (
          <div
            key={c.title}
            className="flex flex-col gap-3 text-[0.9375rem] md:col-span-3"
          >
            <p className="text-muted-foreground">{c.title}</p>
            {c.links.map((l) =>
              l.external ? (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline hover:underline-offset-4"
                >
                  {l.label}
                </a>
              ) : (
                <Link
                  key={l.label}
                  href={l.href}
                  className="hover:underline hover:underline-offset-4"
                >
                  {l.label}
                </Link>
              ),
            )}
          </div>
        ))}
      </div>
    </footer>
  )
}
