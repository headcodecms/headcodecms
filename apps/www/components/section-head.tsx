export function SectionHead({ label, title, children }: { label: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="grid gap-6 md:grid-cols-12">
      <p className="type-label text-muted-foreground md:col-span-3">{label}</p>
      <div className="flex flex-col gap-6 md:col-span-9">
        <h2 className="type-h2 max-w-[20ch]">{title}</h2>
        {children}
      </div>
    </div>
  )
}
