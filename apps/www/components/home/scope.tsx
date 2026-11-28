import Link from "next/link"

// "90% of websites": one dot per 1% of websites, 90 filled, 10 outlined.
export function Scope() {
  return (
    <section className="theme-blue section-y">
      <div className="container-page grid items-center gap-16 md:grid-cols-12">
        <div className="flex flex-col gap-8 md:col-span-7">
          <p className="type-label text-muted-foreground">Honest scope</p>
          <h2 className="type-display">
            <em>90%</em> of websites with a CMS need exactly this much.
          </h2>
          <p className="type-lead max-w-[36rem] text-muted-foreground">
            Pages, articles, SEO, an image library, a small team of editors and their agents. That&apos;s Headcode. No
            more, on purpose.
          </p>
          <p className="type-body max-w-[36rem] text-muted-foreground">
            The other 10% are large enterprises with approval chains, print workflows and a hundred integrations. They
            need an enterprise platform. I&apos;ve built those for twenty years, and I&apos;ll gladly tell you if
            you&apos;re one of them. And many sites need no CMS at all anymore:{" "}
            <Link href="/articles/which-cms" className="underline underline-offset-4">
              how to tell
            </Link>
            .
          </p>
        </div>

        <figure className="flex flex-col gap-6 md:col-span-5">
          <div className="grid grid-cols-10 gap-2" aria-hidden>
            {Array.from({ length: 100 }, (_, i) => (
              <span
                key={i}
                className={i < 90 ? "aspect-square rounded-full bg-foreground" : "aspect-square rounded-full border-2 border-foreground/50"}
              />
            ))}
          </div>
          <figcaption className="grid grid-cols-2 gap-6 border-t pt-6 text-sm">
            <span className="flex flex-col gap-1">
              <span className="flex items-center gap-2 font-medium">
                <span className="size-3 rounded-full bg-foreground" /> 90% of websites
              </span>
              <span className="text-muted-foreground">Headcode is all they need</span>
            </span>
            <span className="flex flex-col gap-1">
              <span className="flex items-center gap-2 font-medium">
                <span className="size-3 rounded-full border-2 border-foreground/50" /> 10% of websites
              </span>
              <span className="text-muted-foreground">Need an enterprise platform</span>
            </span>
          </figcaption>
        </figure>
      </div>
    </section>
  )
}
