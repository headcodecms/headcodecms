import Link from 'next/link'

import { ArticleCard, Cover, Meta } from '@/components/article-card'
import { type Article, articleHref, tagHref, tags } from '@/lib/articles'
import { cn } from '@/lib/utils'

const topicColors: Record<string, [string, string]> = {
  all: ['oklch(0 0 0)', 'oklch(1 0 0)'],
  headcode: ['oklch(0.955 0 0)', 'oklch(0 0 0)'],
  mstack: ['var(--blue)', 'oklch(1 0 0)'],
  infrastructure: ['oklch(0 0 0)', 'oklch(1 0 0)'],
  perspectives: ['oklch(0.94 0.035 266)', 'oklch(0 0 0)'],
  comparisons: ['oklch(1 0 0)', 'oklch(0 0 0)'],
}

export function TagFilter({
  allArticles,
  active,
}: {
  allArticles: Article[]
  active?: string
}) {
  const items = [
    { name: 'All', href: '/articles', key: 'all', count: allArticles.length },
    ...tags
      .map((t) => ({
        name: t.name,
        href: tagHref(t),
        key: t.slug,
        count: allArticles.filter((a) => a.tag === t.slug).length,
      }))
      .filter((t) => t.count > 0 || t.key === active),
  ]
  return (
    <nav aria-label="Article topics" className="flex flex-wrap gap-2">
      {items.map((t) => {
        const current = t.key === (active ?? 'all')
        const [bg, fg] = topicColors[t.key] ?? ['oklch(0.955 0 0)', 'oklch(0 0 0)']
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={current ? 'page' : undefined}
            style={{ '--topic-bg': bg, '--topic-fg': fg } as React.CSSProperties}
            className={cn(
              'flex items-center gap-2.5 rounded-full border py-2 pr-4 pl-3 text-sm transition-colors duration-200',
              'hover:border-foreground hover:bg-(--topic-bg) hover:text-(--topic-fg)',
              current && 'border-foreground bg-(--topic-bg) text-(--topic-fg)',
            )}
          >
            <span
              className="size-2.5 rounded-full bg-(--topic-bg) ring-1 ring-current/30"
              style={
                t.key === 'all'
                  ? {
                      background:
                        'conic-gradient(oklch(0.955 0 0) 0 25%, var(--blue) 0 50%, black 0 75%, white 0)',
                    }
                  : undefined
              }
            />
            {t.name}
            <span className="font-mono text-xs opacity-50">{t.count}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export function ArticleIndex({
  list,
  allArticles,
  active,
}: {
  list: Article[]
  allArticles: Article[]
  active?: string
}) {
  const lead = list.find((a) => a.featured) ?? list[0]
  const rest = lead ? list.filter((a) => a !== lead) : []
  return (
    <section className="theme-white pt-12 pb-[calc(var(--section-y)*0.6)] md:pt-16 md:pb-[var(--section-y)]">
      <div className="container-page flex flex-col gap-[var(--section-block)]">
        <TagFilter allArticles={allArticles} active={active} />

        {lead ? (
          <article className="group relative grid gap-8 md:grid-cols-12">
            <div className="md:col-span-8">
              <Cover article={lead} large tinted />
            </div>
            <div className="flex flex-col justify-end gap-4 md:col-span-4">
              <Meta article={lead} />
              <h2 className="type-h2">
                <Link
                  href={articleHref(lead)}
                  className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-8"
                >
                  {lead.title}
                </Link>
              </h2>
              <p className="type-body text-muted-foreground">{lead.excerpt}</p>
            </div>
          </article>
        ) : (
          <p className="type-body text-muted-foreground">No articles published yet.</p>
        )}

        {rest.length > 0 ? (
          <div className="grid gap-x-8 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((a) => (
              <ArticleCard key={a.slug} article={a} tinted />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}
