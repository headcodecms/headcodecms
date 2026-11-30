const paragraphs = [
  'For twenty-five years I have built enterprise software, e-commerce platforms and content systems, including work for brands like Sony and SodaStream / Pepsi.',
  'With coding agents, most simple websites no longer need a CMS at all. A CMS only earns its place when multiple people and AI agents edit the same content and need a clean draft, preview, and publish boundary.',
  'Just as importantly, Headcode shows in practice what mstack and mstack-hub make possible for companies: fast, privacy-first, EU-compliant Rust MCP backends running on European servers or your own hardware for a few euros a month.',
]

export function Story() {
  return (
    <section id="story" className="theme-sky section-y">
      <div className="container-page grid gap-12 md:grid-cols-12">
        <p className="type-label text-muted-foreground md:col-span-3">
          Why I build Headcode
        </p>
        <div className="flex flex-col gap-10 md:col-span-9">
          <blockquote className="type-h2 max-w-[24ch]">
            “I&apos;ve built enterprise platforms for twenty-five years. Now{' '}
            <em>mstack</em> and agents rewrite the stack.”
          </blockquote>
          <div className="grid gap-8 md:grid-cols-2">
            {paragraphs.map((p) => (
              <p key={p} className="type-body text-muted-foreground">
                {p}
              </p>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <span className="grid size-12 place-items-center rounded-full bg-foreground text-sm font-medium text-background">
              MT
            </span>
            <div>
              <p className="font-medium">
                <a
                  href="https://www.linkedin.com/in/markustripp/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline-offset-4 hover:underline"
                >
                  Markus Tripp
                </a>
              </p>
              <p className="text-sm text-muted-foreground">
                Creator of Headcode CMS &amp; mstack · Salzburg, Austria
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
