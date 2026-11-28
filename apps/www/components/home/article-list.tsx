import { ArticleCard } from "@/components/article-card"
import type { Article } from "@/lib/articles"
import { cn } from "@/lib/utils"

// Article previews: a horizontal rail of cards with a typographic cover, meta, title and summary.
export function ArticleList({
  id,
  title,
  link,
  articles,
  theme = "theme-white",
}: {
  id?: string
  title: React.ReactNode
  link: { label: string; href: string }
  articles: Article[]
  theme?: string
}) {
  return (
    <section id={id} className={cn(theme, "section-y")}>
      <div className="container-page flex flex-col gap-[var(--section-block)]">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="type-h2 max-w-[20ch]">{title}</h2>
          <a href={link.href} className="text-base underline underline-offset-4">
            {link.label}
          </a>
        </div>

        <div className="-mx-[var(--gutter)] flex snap-x snap-mandatory scroll-px-[var(--gutter)] gap-6 overflow-x-auto px-[var(--gutter)] pb-10 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin] md:gap-8 md:pb-12">
          {articles.map((a) => (
            <ArticleCard key={a.slug} article={a} className="w-[80%] shrink-0 snap-start sm:w-[45%] lg:w-[30%]" />
          ))}
        </div>
      </div>
    </section>
  )
}
