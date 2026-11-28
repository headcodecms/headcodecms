const principles = [
  { title: "Simple on purpose", text: "The simplest solution wins. Every feature has to earn its place." },
  { title: "Open source, MIT", text: "No lock-in. Read every line, fork it, run it anywhere." },
  { title: "Performance over animation", text: "Prerendered by default. Pages load instantly, on every device." },
  { title: "Runs where you want", text: "Your laptop, Vercel or your own server. Same code, same content." },
]

export function Principles() {
  return (
    <section className="theme-black section-y">
      <div className="container-page grid gap-12 md:grid-cols-12">
        <p className="type-label text-muted-foreground md:col-span-3">Principles</p>
        <div className="grid gap-12 md:col-span-9 md:grid-cols-2 xl:grid-cols-4">
          {principles.map((p) => (
            <div key={p.title} className="flex flex-col gap-3">
              <h3 className="type-h3">{p.title}</h3>
              <p className="type-body text-muted-foreground">{p.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
