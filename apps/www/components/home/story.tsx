const paragraphs = [
  "For most of my career I've customized enterprise content platforms for publishers and brands. They are powerful, but heavy, expensive and slow to change.",
  "Today anyone can prompt a beautiful website in an afternoon. What's missing is the part I know best: a clean content model, editing for real people, and a setup that still holds up in year three.",
  "Headcode is that missing part. Open source, Next.js for the site, a small Rust core for the content, and designed to be set up by an AI agent that asks the right questions first.",
]

export function Story() {
  return (
    <section id="story" className="theme-sky section-y">
      <div className="container-page grid gap-12 md:grid-cols-12">
        <p className="type-label text-muted-foreground md:col-span-3">Why I build Headcode</p>
        <div className="flex flex-col gap-10 md:col-span-9">
          <blockquote className="type-h2 max-w-[24ch]">
            “I&apos;ve built content systems for twenty years. Then <em>AI</em> changed how websites are made.”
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
                  href="https://x.com/markustripp"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline-offset-4 hover:underline"
                >
                  Markus Tripp
                </a>
              </p>
              <p className="text-sm text-muted-foreground">Creator of Headcode CMS</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
