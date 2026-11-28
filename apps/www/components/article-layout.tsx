import Link from 'next/link'

import { ArticleCard, Avatar } from '@/components/article-card'
import {
  type Article,
  formatDate,
  getAuthor,
  getTag,
  related,
  tagHref,
} from '@/lib/articles'

export function ArticleLayout({
  article,
  allArticles,
  children,
}: {
  article: Article
  allArticles: Article[]
  children: React.ReactNode
}) {
  const tag = getTag(article.tag)
  const author = getAuthor(article.author)
  const nextArticles = related(allArticles, article)
  return (
    <>
      <header className="theme-blue pt-20 pb-16 md:pt-28 md:pb-24">
        <div className="container-page flex flex-col gap-8">
          <p className="type-label flex flex-wrap items-center gap-x-3 gap-y-2 text-muted-foreground">
            {tag ? (
              <Link
                href={tagHref(tag)}
                className="rounded-full border px-3 py-1 text-foreground hover:bg-foreground hover:text-background"
              >
                {tag.label}
              </Link>
            ) : null}
            <time dateTime={article.publishedAt}>
              {formatDate(article.publishedAt)}
            </time>
            <span aria-hidden>·</span>
            <span>{article.readingTime} min read</span>
          </p>
          <h1 className="type-display max-w-[16ch]">
            {article.headline ?? article.title}
          </h1>
          <p className="type-lead max-w-[42rem] text-muted-foreground">
            {article.excerpt}
          </p>
          <div className="flex items-center gap-4 pt-2">
            <Avatar author={author} size="lg" />
            <div>
              <p className="font-medium">
                <a
                  href={author.profile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`${author.name} on ${author.profile.network}`}
                  className="underline-offset-4 hover:underline"
                >
                  {author.name}
                </a>
              </p>
              <p className="text-sm text-muted-foreground">{author.role}</p>
            </div>
          </div>
        </div>
      </header>

      <article className="theme-white section-y">
        <div className="container-page rich-text">{children}</div>
      </article>

      {nextArticles.length > 0 ? (
        <section className="theme-white pb-[calc(var(--section-y)*0.6)] md:pb-[var(--section-y)]">
          <div className="container-page flex flex-col gap-[var(--section-block)]">
            <div className="flex flex-wrap items-end justify-between gap-6 border-t pt-12">
              <h2 className="type-h2">
                Read <em>next</em>
              </h2>
              <Link
                href="/articles"
                className="text-base underline underline-offset-4"
              >
                All articles
              </Link>
            </div>
            <div className="grid gap-x-8 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
              {nextArticles.map((a) => (
                <ArticleCard key={a.slug} article={a} tinted />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  )
}
