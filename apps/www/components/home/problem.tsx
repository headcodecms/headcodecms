import { SectionHead } from "@/components/section-head"

const points = [
  { title: "Content lives in code", text: "Every typo fix means a new prompt, a new commit and a new deploy. Your team can't help." },
  { title: "It doesn't grow with you", text: "Ten pages work. A hundred articles, three languages and a shop don't." },
  { title: "Search is an afterthought", text: "Metadata, sitemaps and structured data are missing. Neither Google nor AI assistants find you." },
]

export function Problem() {
  return (
    <section className="theme-white section-y">
      <div className="container-page flex flex-col gap-[var(--section-block)]">
        <SectionHead label="The problem" title="Vibe coding gets you a website. Not a way to run it." />
        <div className="grid border-t md:grid-cols-12">
          <div className="hidden md:col-span-3 md:block" />
          <div className="grid gap-10 pt-10 md:col-span-9 md:grid-cols-3">
            {points.map((p, i) => (
              <div key={p.title} className="flex flex-col gap-3">
                <span className="text-sm text-muted-foreground">0{i + 1}</span>
                <h3 className="type-h3">{p.title}</h3>
                <p className="type-body text-muted-foreground">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
