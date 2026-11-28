// Blue page header for subpages: label, display title, lead, optional extras below.
export function PageHeader({
  label,
  title,
  lead,
  children,
}: {
  label: React.ReactNode
  title: React.ReactNode
  lead?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <header className="theme-blue pt-20 pb-16 md:pt-28 md:pb-24">
      <div className="container-page flex flex-col gap-8">
        <div className="type-label text-muted-foreground">{label}</div>
        <h1 className="type-display max-w-[16ch]">{title}</h1>
        {lead && <p className="type-lead max-w-[42rem] text-muted-foreground">{lead}</p>}
        {children}
      </div>
    </header>
  )
}
