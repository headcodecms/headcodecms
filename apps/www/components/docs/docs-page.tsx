import Link from "next/link"
import { docsNav, docsPages } from "@/lib/docs"
import { cn } from "@/lib/utils"

// Docs page like an article: blue header, then the text. On desktop a menu on the left,
// on phones the same menu folds away above the text. Prev/next at the end.
function Menu({ current }: { current: string }) {
  return (
    <nav aria-label="Docs" className="flex flex-col gap-7 text-[0.9375rem]">
      {docsNav.map((g) => (
        <div key={g.group} className="flex flex-col gap-1">
          <p className="type-label pb-1 text-muted-foreground">{g.group}</p>
          {g.pages.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              aria-current={p.href === current ? "page" : undefined}
              className={cn(
                "-ml-3 flex items-center justify-between rounded-sm border-l-2 border-transparent py-1.5 pr-2 pl-3 hover:bg-card",
                p.href === current && "border-blue bg-card font-medium"
              )}
            >
              {p.title}
              {p.soon && <span className="text-xs text-muted-foreground">Soon</span>}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  )
}

export function DocsPage({
  href,
  title,
  lead,
  children,
}: {
  href: string
  title: React.ReactNode
  lead: React.ReactNode
  children: React.ReactNode
}) {
  const i = docsPages.findIndex((p) => p.href === href)
  const page = docsPages[i]
  const prev = docsPages[i - 1]
  const next = docsPages[i + 1]
  return (
    <>
      <header className="theme-blue pt-20 pb-16 md:pt-28 md:pb-24">
        <div className="container-page flex flex-col gap-8">
          <p className="type-label text-muted-foreground">Docs · {page.group}</p>
          <h1 className="type-display max-w-[16ch]">{title}</h1>
          <p className="type-lead max-w-[42rem] text-muted-foreground">{lead}</p>
        </div>
      </header>

      {/* Phones: a bar under the header that shows where you are and opens the menu. */}
      <details key={href} className="group theme-gray sticky top-16 z-30 border-b md:hidden">
        <summary className="container-page flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-baseline gap-2 text-[0.9375rem]">
            <span className="shrink-0 text-muted-foreground max-[22rem]:hidden">{page.group}</span>
            <span className="text-muted-foreground max-[22rem]:hidden">/</span>
            <span className="truncate font-medium">{page.title}</span>
          </span>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-background" aria-hidden>
            <svg viewBox="0 0 12 12" className="size-3 transition-transform duration-200 group-open:rotate-180">
              <path d="M2 4.5 6 8.5l4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </span>
        </summary>
        <div className="container-page max-h-[70vh] overflow-y-auto border-t pt-6 pb-8">
          <Menu current={href} />
        </div>
      </details>

      <div className="theme-white section-y">
        <div className="container-page grid gap-12 md:grid-cols-12 md:gap-16">
          <aside className="hidden md:col-span-3 md:block">
            <div className="sticky top-24">
              <Menu current={href} />
            </div>
          </aside>

          <div className="flex min-w-0 flex-col gap-20 md:col-span-9 lg:col-span-8">
            <article className="rich-text rich-text-start">{children}</article>

            <nav aria-label="Previous and next" className="grid gap-4 border-t pt-8 sm:grid-cols-2">
              {prev ? (
                <Link href={prev.href} className="group flex flex-col gap-1 rounded-sm border p-5 hover:border-foreground">
                  <span className="text-sm text-muted-foreground">← Previous</span>
                  <span className="font-medium">{prev.title}</span>
                </Link>
              ) : (
                <span />
              )}
              {next && (
                <Link href={next.href} className="group flex flex-col gap-1 rounded-sm border p-5 text-right hover:border-foreground">
                  <span className="text-sm text-muted-foreground">Next →</span>
                  <span className="font-medium">{next.title}</span>
                </Link>
              )}
            </nav>
          </div>
        </div>
      </div>
    </>
  )
}

// A highlighted note inside the text.
export function Note({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <aside className="flex flex-col gap-1 rounded-sm bg-card p-5 text-base">
      <p className="font-medium">{title}</p>
      <div className="text-muted-foreground">{children}</div>
    </aside>
  )
}
