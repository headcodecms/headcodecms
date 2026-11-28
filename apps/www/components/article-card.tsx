import Link from "next/link"
import { type Article, type Author, articleHref, formatDate, getTag, tagHref } from "@/lib/articles"
import { cn } from "@/lib/utils"

// Typographic cover: tag and reading time on top, big cover text below.
// Plain covers are light gray; tinted covers take the colors of their tag.
export function Cover({ article, large, tinted }: { article: Article; large?: boolean; tinted?: boolean }) {
  const theme = tinted ? (getTag(article.tag)?.theme ?? "theme-gray") : "theme-gray"
  return (
    <div
      className={cn(
        theme,
        "flex flex-col justify-between overflow-hidden rounded-sm p-6 md:p-8",
        theme === "theme-white" && "border",
        large ? "aspect-[16/10]" : "aspect-[4/3]"
      )}
    >
      <div className="flex justify-between font-mono text-xs">
        <TagLink article={article} />
        <span className="text-muted-foreground">{article.readingTime} min</span>
      </div>
      <p
        className={cn(
          "font-medium tracking-[-0.055em] [&_em]:font-serif [&_em]:font-normal [&_em]:tracking-[-0.02em]",
          large ? "text-[clamp(3.5rem,9vw,8.5rem)] leading-[0.9]" : "text-[clamp(2.5rem,5vw,4rem)] leading-[0.92]"
        )}
      >
        {article.cover}
      </p>
    </div>
  )
}

// The category of an article, linked to its filtered overview. Sits above the card's
// stretched title link (relative z-10), so a click filters instead of opening the article.
export function TagLink({ article }: { article: Article }) {
  const tag = getTag(article.tag)!
  return (
    <Link href={tagHref(tag)} className="relative z-10 underline-offset-4 hover:underline">
      {tag.label}
    </Link>
  )
}

export function Avatar({ author, size = "sm" }: { author: Author; size?: "sm" | "lg" }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-foreground font-medium text-background",
        size === "sm" ? "size-7 text-[0.625rem]" : "size-12 text-sm"
      )}
      aria-hidden
    >
      {author.initials}
    </span>
  )
}

export function Meta({ article }: { article: Article }) {
  return (
    <p className="text-sm text-muted-foreground">
      <TagLink article={article} /> · {formatDate(article.publishedAt)}
    </p>
  )
}

// Card for rails and grids: cover, category and date, title, two to three lines of excerpt.
// The title link stretches over the whole card; only the category links elsewhere.
export function ArticleCard({ article, className, tinted }: { article: Article; className?: string; tinted?: boolean }) {
  return (
    <article className={cn("group relative flex flex-col gap-4", className)}>
      <Cover article={article} tinted={tinted} />
      <Meta article={article} />
      <h3 className="type-h3">
        <Link href={articleHref(article)} className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">
          {article.title}
        </Link>
      </h3>
      <p className="type-body line-clamp-3 max-w-[40ch] text-muted-foreground">{article.excerpt}</p>
    </article>
  )
}
