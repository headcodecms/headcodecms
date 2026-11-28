import Link from "next/link"

// One line in the hero: not every website needs a CMS. The details are in the article.
export function WhichCms() {
  return (
    <div className="flex flex-col gap-2 border-t border-foreground/25 pt-6 text-base md:flex-row md:items-baseline md:justify-between md:gap-10">
      <p>With AI, not every website needs a CMS. When yours needs a simple one, Headcode is a good choice.</p>
      <Link href="/articles/which-cms" className="shrink-0 underline underline-offset-4">
        None, simple or enterprise? <span aria-hidden>→</span>
      </Link>
    </div>
  )
}
