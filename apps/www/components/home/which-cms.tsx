import Link from 'next/link'

// Honest framing right in the hero: most simple sites don't need a CMS anymore.
export function WhichCms() {
  return (
    <div className="flex flex-col gap-2 border-t border-foreground/25 pt-6 text-base md:flex-row md:items-baseline md:justify-between md:gap-10">
      <p>
        Most simple websites don&apos;t need a CMS anymore. When humans and
        agents edit together, Headcode is a great fit.
      </p>
      <Link
        href="/articles/which-cms"
        className="shrink-0 underline underline-offset-4"
      >
        No CMS, simple or enterprise? <span aria-hidden>→</span>
      </Link>
    </div>
  )
}
