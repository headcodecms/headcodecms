import { SectionHead } from "@/components/section-head"

const steps = [
  { n: "01", title: "Prompt", text: "Tell your coding agent what your site needs: pages, articles, a shop, docs." },
  { n: "02", title: "Answer", text: "Your agent asks back: who edits, where it runs, what to include. No guessing." },
  { n: "03", title: "Own it", text: "You get a content model in Zod, an admin and a fast site. All code, all yours." },
]

function StepVisual({ step }: { step: number }) {
  return (
    <div className="flex h-64 flex-col justify-center gap-3 overflow-hidden rounded-sm border bg-card p-6 text-sm">
      {step === 0 && (
        <div className="flex flex-col gap-2 font-mono text-xs leading-relaxed">
          <span className="text-muted-foreground">~/my-site $ claude</span>
          <span>
            &gt; Add Headcode CMS. Pages, blog, SEO.
            <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-foreground" aria-hidden />
          </span>
        </div>
      )}
      {step === 1 && (
        <div className="flex flex-col gap-2">
          <span className="text-xs text-muted-foreground">Where does it run?</span>
          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full border px-3 py-1.5 text-muted-foreground">Local</span>
            <span className="rounded-full bg-foreground px-3 py-1.5 text-background">✓ Vercel</span>
            <span className="rounded-full border px-3 py-1.5 text-muted-foreground">Own server</span>
          </div>
          <span className="mt-2 text-xs text-muted-foreground">Who edits?</span>
          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full bg-foreground px-3 py-1.5 text-background">✓ My team</span>
            <span className="rounded-full bg-foreground px-3 py-1.5 text-background">✓ Claude</span>
          </div>
        </div>
      )}
      {step === 2 && (
        <pre className="font-mono text-xs leading-relaxed">
          <span className="text-muted-foreground">{"// headcode/sections.ts"}</span>
          {"\nexport const article = {\n  name: \"article\",\n  fields: {\n    title: TextField(),\n    body: RichtextField(),\n    image: ImageField(),\n  },\n}"}
        </pre>
      )}
    </div>
  )
}

export function How() {
  return (
    <section className="theme-white section-y">
      <div className="container-page flex flex-col gap-[var(--section-block)]">
        <SectionHead label="How it works" title="From prompt to production in three steps." />
        <div className="grid gap-12 md:grid-cols-3 md:gap-10">
          {steps.map((s, i) => (
            <div key={s.n} className="flex flex-col gap-6">
              <StepVisual step={i} />
              <div className="flex flex-col gap-2">
                <h3 className="type-h3">
                  <span className="text-muted-foreground">{s.n}</span> {s.title}
                </h3>
                <p className="type-body text-muted-foreground">{s.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
