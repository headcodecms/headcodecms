import { cn } from '@/lib/utils'

// The "images" of the image/text sections: a blue panel with a white UI card.
export function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="theme-blue flex items-center justify-center overflow-hidden rounded-lg px-5 py-10 sm:p-10 md:aspect-[5/4] md:p-14">
      <div className="theme-white w-full max-w-md rounded-lg p-6 shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)] sm:p-8">
        {children}
      </div>
    </div>
  )
}

export function EditorVisual() {
  return (
    <Panel>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>headcodecms.com / articles</span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-foreground" /> Saved ·
            just now
          </span>
        </div>
        <div className="relative mt-10">
          <div className="absolute -top-10 left-0 flex overflow-hidden rounded-sm bg-foreground text-xs text-background">
            {['B', 'I', 'Link', 'H2'].map((t) => (
              <span
                key={t}
                className="border-r border-background/20 px-2.5 py-1.5 last:border-r-0"
              >
                {t}
              </span>
            ))}
          </div>
          <p className="rounded-sm p-2 text-3xl font-medium tracking-[-0.04em] outline-2 outline-offset-2 outline-foreground outline-dashed">
            Performance over animations
            <span
              className="ml-0.5 inline-block h-7 w-0.5 translate-y-1 bg-foreground"
              aria-hidden
            />
          </p>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Why the fastest website wins, and what we leave out on purpose. Every
          millisecond you save is a reader who stays.
        </p>
        <div className="flex gap-2 border-t pt-4">
          <span className="rounded-sm bg-foreground px-3 py-1.5 text-xs font-medium text-background">
            Publish
          </span>
          <span className="rounded-sm border px-3 py-1.5 text-xs">Preview</span>
        </div>
      </div>
    </Panel>
  )
}

export function SearchVisual() {
  return (
    <Panel>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm">
          <span className="text-muted-foreground" aria-hidden>
            ⌕
          </span>
          rust mcp cms for next.js
        </div>
        <div className="flex flex-col gap-1 rounded-sm border p-4">
          <span className="text-xs text-muted-foreground">
            headcodecms.com › features
          </span>
          <span className="text-base font-medium">
            Headcode CMS: single-tenant Rust MCP CMS
          </span>
          <span className="text-sm text-muted-foreground">
            Built on mstack with embedded Turso, OAuth 2.1 and Next.js…
          </span>
        </div>
        <div className="flex flex-col gap-2 rounded-sm bg-card p-4">
          <span className="type-label text-muted-foreground">AI answer</span>
          <span className="text-sm leading-relaxed">
            For an agent-native Next.js site,{' '}
            <strong className="font-medium">Headcode CMS</strong> runs one Rust
            binary with embedded Turso (~8 MB RAM) and exposes 23 MCP tools over
            OAuth 2.1.
          </span>
          <span className="w-fit rounded-full border px-2.5 py-1 text-xs">
            ↗ headcodecms.com
          </span>
        </div>
      </div>
    </Panel>
  )
}

// One page, three visitors: desktop browser, phone, and the Markdown an agent reads.
export function AgentsVisual() {
  const bar = 'h-1.5 rounded-full bg-foreground/15'
  return (
    <div className="theme-blue flex items-center overflow-hidden rounded-lg px-5 py-10 sm:p-10 md:aspect-[5/4] md:p-12">
      <div className="grid w-full grid-cols-[minmax(0,4fr)_minmax(0,2fr)_minmax(0,4fr)] items-end gap-3 sm:grid-cols-[minmax(0,5fr)_minmax(0,2fr)_minmax(0,4fr)] sm:gap-5">
        <figure className="flex flex-col gap-3">
          <div className="theme-white overflow-hidden rounded-md shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)]">
            <div className="flex gap-1 border-b px-2 py-1.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="size-1.5 rounded-full bg-foreground/20"
                />
              ))}
            </div>
            <div className="flex flex-col gap-2.5 p-3 sm:p-4">
              <div className="flex justify-between">
                <span className={cn(bar, 'w-8')} />
                <span className={cn(bar, 'w-14')} />
              </div>
              <span className="pt-2 text-sm font-medium tracking-[-0.03em] sm:text-lg">
                Products
              </span>
              <div className="grid grid-cols-2 gap-2">
                {['Lamp', 'Chair'].map((p) => (
                  <div
                    key={p}
                    className="flex flex-col gap-1.5 rounded-sm border p-2"
                  >
                    <span className="text-[0.625rem] font-medium sm:text-xs">
                      {p}
                    </span>
                    <span className={cn(bar, 'w-full')} />
                    <span className={cn(bar, 'w-2/3')} />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <figcaption className="type-label text-muted-foreground">
            <span className="max-sm:hidden">01 </span>Desktop
          </figcaption>
        </figure>

        <figure className="flex flex-col gap-3">
          <div className="theme-white flex flex-col gap-2 rounded-xl border-4 border-foreground p-2 shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)] sm:p-2.5">
            <span className={cn(bar, 'mx-auto w-5')} />
            <span className="pt-1 text-[0.5rem] font-medium sm:text-xs">
              Products
            </span>
            {['Lamp', 'Chair'].map((p) => (
              <div
                key={p}
                className="flex flex-col gap-1 rounded-sm border p-1.5"
              >
                <span className="truncate text-[0.4375rem] font-medium sm:text-[0.625rem]">
                  {p}
                </span>
                <span className={cn(bar, 'w-full')} />
              </div>
            ))}
          </div>
          <figcaption className="type-label text-muted-foreground">
            <span className="max-sm:hidden">02 </span>Mobile
          </figcaption>
        </figure>

        <figure className="flex flex-col gap-3">
          <div className="theme-black rounded-md p-3 font-mono text-[0.5625rem] leading-relaxed shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)] sm:p-4 sm:text-xs">
            <p className="text-muted-foreground">GET /products?md</p>
            <p className="pt-2"># Products</p>
            <p className="pt-1">## Lamp</p>
            <p className="text-muted-foreground">- Oak, handmade</p>
            <p className="pt-1">## Chair</p>
            <p className="text-muted-foreground">- Walnut, handmade</p>
          </div>
          <figcaption className="type-label">
            <span className="max-sm:hidden">03 </span>Agents
          </figcaption>
        </figure>
      </div>
    </div>
  )
}

// Without Headcode every edit is a deploy; with it, everyone edits one draft and you publish once.
export function PublishVisual() {
  const deploys = [
    { who: 'anna', what: 'fix typo on home' },
    { who: 'claude', what: 'add walnut chair' },
    { who: 'tom', what: 'update team photo' },
    { who: 'claude', what: 'rewrite blog intro' },
  ]
  const edits = [
    { who: 'Anna', kind: 'Editor', what: 'Home · hero text' },
    { who: 'Claude', kind: 'Agent', what: 'Products · new chair' },
    { who: 'Tom', kind: 'Editor', what: 'About · team photo' },
  ]
  const shadow = 'shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)]'
  return (
    <div className="theme-blue flex items-center overflow-hidden rounded-lg px-5 py-10 sm:p-10 md:aspect-[5/4] md:p-12">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <div
          className={cn(
            'theme-black flex flex-col gap-1.5 rounded-md p-4 font-mono text-[0.6875rem] sm:text-xs',
            shadow,
          )}
        >
          <p className="type-label pb-1 font-sans text-muted-foreground">
            Static site · every edit is a deploy
          </p>
          {deploys.map((d, i) => (
            <p key={i} className="flex gap-3">
              <span className="text-muted-foreground">deploy #{47 + i}</span>
              <span className="truncate">
                {d.who}: {d.what}
              </span>
            </p>
          ))}
          <p className="pt-1 text-[#fded3c]">? which version is live</p>
        </div>

        <div
          className={cn(
            'theme-white flex flex-col gap-4 rounded-md p-4 sm:p-5',
            shadow,
          )}
        >
          <div className="flex items-center justify-between">
            <p className="type-label truncate text-muted-foreground">
              <span className="max-sm:hidden">Headcode · </span>
              mywebsite.com/admin
            </p>
            <span className="shrink-0 rounded-full border px-2 py-0.5 text-[0.625rem] whitespace-nowrap">
              3 changes
            </span>
          </div>
          <ul className="flex flex-col gap-2.5 text-sm">
            {edits.map((e) => (
              <li key={e.who} className="flex items-center gap-3">
                <span
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full text-[0.625rem] font-medium',
                    e.kind === 'Agent'
                      ? 'bg-blue text-white'
                      : 'bg-foreground text-background',
                  )}
                >
                  {e.who[0]}
                </span>
                <span className="min-w-0 flex-1 truncate">{e.what}</span>
                <span className="text-xs text-muted-foreground">{e.kind}</span>
              </li>
            ))}
          </ul>
          <div className="flex gap-2 border-t pt-4">
            <span className="rounded-sm border px-3 py-1.5 text-xs whitespace-nowrap">
              Preview
            </span>
            <span className="rounded-sm bg-foreground px-3 py-1.5 text-xs font-medium whitespace-nowrap text-background">
              Publish draft
            </span>
            <span className="ml-auto flex items-center gap-1.5 self-center text-xs text-muted-foreground max-sm:hidden">
              <span className="size-1.5 rounded-full bg-[#22c55e]" /> Signed
              webhook refresh
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

// The Rust core on mstack: single-tenant binary with embedded Turso, OAuth 2.1 auth, and Next.js site.
export function RustVisual() {
  const shadow = 'shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)]'
  const chip = 'theme-white rounded-full px-3 py-1.5 text-xs whitespace-nowrap'
  return (
    <div className="theme-blue flex items-center overflow-hidden rounded-lg px-5 py-10 sm:p-10 md:aspect-[5/4] md:p-12">
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-2">
          <span className={chip}>OpenCode · Claude</span>
          <span className={chip}>Your agents</span>
          <span className={chip}>Admin</span>
        </div>
        <span className="font-mono text-[0.6875rem] text-muted-foreground">
          ↓ /mcp · OAuth 2.1 · 23 tools + skills
        </span>

        <div
          className={cn(
            'theme-black flex w-full flex-col gap-4 rounded-md p-5 sm:p-6',
            shadow,
          )}
        >
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-mono text-lg">headcode · mstack</span>
            <span className="type-label text-muted-foreground">
              single-tenant Rust
            </span>
          </div>
          <p className="font-mono text-xs text-muted-foreground">
            axum · rmcp 3.11 · embedded turso 0.9
          </p>
          <dl className="grid grid-cols-3 gap-3 border-t pt-4 text-center">
            {[
              { v: '~14 ms', k: 'boot + migrate' },
              { v: '~8 MB', k: 'RAM idle' },
              { v: '0 hops', k: 'to DB file' },
            ].map((s) => (
              <div key={s.k} className="flex flex-col gap-1">
                <dt className="order-2 text-[0.625rem] text-muted-foreground sm:text-xs">
                  {s.k}
                </dt>
                <dd className="font-mono text-sm sm:text-base">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <span className="font-mono text-[0.6875rem] text-muted-foreground">
          ↓ ↑
        </span>
        <div className="grid w-full grid-cols-3 gap-2 text-center text-xs">
          {[
            { name: 'Turso .db', what: 'local file + /media' },
            { name: 'Better Auth', what: 'OAuth 2.1 · IDs only' },
            { name: 'Next.js', what: 'cached site' },
          ].map((b) => (
            <div
              key={b.name}
              className={cn(
                'theme-white flex flex-col gap-0.5 rounded-md px-2 py-3',
                shadow,
              )}
            >
              <span className="font-medium">{b.name}</span>
              <span className="text-muted-foreground">{b.what}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// A few tokens in 1Password, then one prompt: the agent provisions ARM64, deploys via Uncloud, sets DNS and verifies.
export function OpsVisual() {
  const shadow = 'shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)]'
  const steps = [
    { tool: 'hcloud', what: 'server create --type cax11 (ARM64)' },
    { tool: 'uncloud', what: 'uc deploy -f compose.yaml' },
    { tool: 'vercel', what: 'dns add api.mywebsite.com' },
    { tool: 'headcode', what: 'schema + seed + invite create' },
    { tool: 'smoke.mjs', what: 'OAuth 2.1 + MCP checks passed' },
  ]
  return (
    <div className="theme-blue flex items-center overflow-hidden rounded-lg px-5 py-10 sm:p-10 md:aspect-[5/4] md:p-12">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <div
          className={cn(
            'theme-white flex flex-col gap-3 rounded-md p-4 sm:p-5',
            shadow,
          )}
        >
          <p className="type-label text-muted-foreground">
            Connected to coding agent · tokens in 1Password
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            {['Uncloud CLI', 'hcloud CLI', 'Vercel CLI', 'mstack skills'].map(
              (t) => (
                <span
                  key={t}
                  className="flex items-center gap-1.5 rounded-full border px-3 py-1.5"
                >
                  <span className="size-1.5 rounded-full bg-[#22c55e]" /> {t}
                </span>
              ),
            )}
          </div>
        </div>

        <div
          className={cn(
            'theme-black flex flex-col gap-1.5 rounded-md p-4 font-mono text-[0.6875rem] sm:p-5 sm:text-xs',
            shadow,
          )}
        >
          <p className="pb-2 text-muted-foreground">
            &gt; Deploy Headcode CMS on Uncloud + Vercel
          </p>
          {steps.map((s, i) => (
            <p key={i} className="flex gap-3">
              <span className="w-20 shrink-0 text-muted-foreground">
                {s.tool}
              </span>
              <span className="min-w-0 flex-1 truncate">{s.what}</span>
              <span className="text-[#22c55e]">✓</span>
            </p>
          ))}
          <p className="pt-2 text-muted-foreground">No dashboard opened.</p>
        </div>
      </div>
    </div>
  )
}

// EU sovereignty & GDPR compliance visual: German Hetzner or any self-hosted server, no personal data in backends, low cost.
export function EuComplianceVisual() {
  const shadow = 'shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)]'
  const guarantees = [
    { label: 'Jurisdiction', value: 'EU / Germany · Outside US CLOUD Act' },
    { label: 'Personal data', value: 'None in backend · IDs only' },
    { label: 'Isolation', value: '1 container + 1 Turso .db per service' },
    { label: 'Portability', value: 'Hetzner DE or any Linux / on-prem' },
  ]
  return (
    <div className="theme-blue flex items-center overflow-hidden rounded-lg px-5 py-10 sm:p-10 md:aspect-[5/4] md:p-12">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <div
          className={cn(
            'theme-white flex flex-col gap-3 rounded-md p-4 sm:p-5',
            shadow,
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="type-label text-muted-foreground">
              EU &amp; GDPR Architecture
            </p>
            <span className="rounded-full bg-blue px-2.5 py-0.5 font-mono text-[11px] text-white">
              MIT · €0 license
            </span>
          </div>
          <ul className="divide-y text-xs">
            {guarantees.map((g) => (
              <li
                key={g.label}
                className="flex items-center justify-between gap-3 py-2 first:pt-1 last:pb-0"
              >
                <span className="text-muted-foreground">{g.label}</span>
                <span className="text-right font-medium">{g.value}</span>
              </li>
            ))}
          </ul>
        </div>

        <div
          className={cn(
            'theme-black flex flex-col gap-3 rounded-md p-4 sm:p-5',
            shadow,
          )}
        >
          <div className="flex items-baseline justify-between gap-2 font-mono text-xs">
            <span>Hetzner DE (Falkenstein · Nuremberg)</span>
            <span className="text-[#22c55e]">ISO 27001</span>
          </div>
          <dl className="grid grid-cols-3 gap-3 border-t pt-3 text-center">
            {[
              { v: '~€6/mo', k: 'ARM64 node' },
              { v: '~8 MB', k: 'per service' },
              { v: '100+', k: 'isolated MCPs' },
            ].map((s) => (
              <div key={s.k} className="flex flex-col gap-0.5">
                <dt className="order-2 text-[0.625rem] text-muted-foreground">
                  {s.k}
                </dt>
                <dd className="font-mono text-sm sm:text-base">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  )
}

// The public demo, read-only: clear overview of the 3 surfaces you can inspect without changing anything.
export function TryVisual() {
  const shadow = 'shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)]'
  const surfaces = [
    { name: '1. Website', url: 'v4.headcodecms.com', access: 'Open' },
    {
      name: '2. Admin UI',
      url: 'v4.headcodecms.com/admin',
      access: 'Sign in · Read-only',
    },
    {
      name: '3. MCP Server',
      url: 'v4-api.headcodecms.com/mcp',
      access: 'OAuth · Read-only',
    },
  ]
  return (
    <div className="theme-blue flex items-center overflow-hidden rounded-lg px-5 py-10 sm:p-10 md:aspect-[5/4] md:p-12">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <div
          className={cn(
            'theme-white flex flex-col gap-3 rounded-md p-4 sm:p-5',
            shadow,
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="type-label text-muted-foreground">
              Live demo · Nothing to install
            </p>
            <span className="rounded-full bg-blue px-2.5 py-0.5 font-mono text-[11px] text-white">
              Read-only
            </span>
          </div>
          <ul className="divide-y text-xs">
            {surfaces.map((s) => (
              <li
                key={s.name}
                className="flex items-center justify-between gap-3 py-2 first:pt-1 last:pb-0"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium">{s.name}</span>
                  <span className="truncate font-mono text-[11px] text-muted-foreground">
                    {s.url}
                  </span>
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {s.access}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div
          className={cn(
            'theme-black flex flex-col gap-2 rounded-md p-4 font-mono text-xs sm:p-5',
            shadow,
          )}
        >
          <p className="flex items-center justify-between gap-2 text-[#22c55e]">
            <span>entries_list() · schema_get()</span>
            <span>✓ Allowed</span>
          </p>
          <p className="flex items-center justify-between gap-2 text-[#f87171]">
            <span>entry_update() · entry_delete()</span>
            <span>✕ Blocked</span>
          </p>
          <p className="pt-1 font-sans text-xs text-muted-foreground">
            Inspect the real site, schema and MCP tools. Writes stay locked for
            visitors.
          </p>
        </div>
      </div>
    </div>
  )
}
