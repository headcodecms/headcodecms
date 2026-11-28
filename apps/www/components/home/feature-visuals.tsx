import { cn } from "@/lib/utils"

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
          <span>headcodecms.com / blog</span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-foreground" /> Saved · just now
          </span>
        </div>
        <div className="relative mt-10">
          <div className="absolute -top-10 left-0 flex overflow-hidden rounded-sm bg-foreground text-xs text-background">
            {["B", "I", "Link", "H2"].map((t) => (
              <span key={t} className="border-r border-background/20 px-2.5 py-1.5 last:border-r-0">
                {t}
              </span>
            ))}
          </div>
          <p className="rounded-sm p-2 text-3xl font-medium tracking-[-0.04em] outline-2 outline-offset-2 outline-foreground outline-dashed">
            Performance over animations
            <span className="ml-0.5 inline-block h-7 w-0.5 translate-y-1 bg-foreground" aria-hidden />
          </p>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Why the fastest website wins, and what we leave out on purpose. Every millisecond you save is a reader who stays.
        </p>
        <div className="flex gap-2 border-t pt-4">
          <span className="rounded-sm bg-foreground px-3 py-1.5 text-xs font-medium text-background">Publish</span>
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
          open source cms for my website
        </div>
        <div className="flex flex-col gap-1 rounded-sm border p-4">
          <span className="text-xs text-muted-foreground">headcodecms.com › features</span>
          <span className="text-base font-medium">Headcode CMS: open source CMS, set up by prompt</span>
          <span className="text-sm text-muted-foreground">Turn your vibe-coded site into a fast, scalable CMS you own…</span>
        </div>
        <div className="flex flex-col gap-2 rounded-sm bg-card p-4">
          <span className="type-label text-muted-foreground">AI answer</span>
          <span className="text-sm leading-relaxed">
            For a small business site, <strong className="font-medium">Headcode CMS</strong> is a good open source option. It is set
            up by prompt and runs on your laptop, on Vercel or on your own server.
          </span>
          <span className="w-fit rounded-full border px-2.5 py-1 text-xs">↗ headcodecms.com</span>
        </div>
      </div>
    </Panel>
  )
}

// One page, three visitors: desktop browser, phone, and the Markdown an agent reads.
export function AgentsVisual() {
  const bar = "h-1.5 rounded-full bg-foreground/15"
  return (
    <div className="theme-blue flex items-center overflow-hidden rounded-lg px-5 py-10 sm:p-10 md:aspect-[5/4] md:p-12">
      <div className="grid w-full grid-cols-[minmax(0,4fr)_minmax(0,2fr)_minmax(0,4fr)] sm:grid-cols-[minmax(0,5fr)_minmax(0,2fr)_minmax(0,4fr)] items-end gap-3 sm:gap-5">
        <figure className="flex flex-col gap-3">
          <div className="theme-white overflow-hidden rounded-md shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)]">
            <div className="flex gap-1 border-b px-2 py-1.5">
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-1.5 rounded-full bg-foreground/20" />
              ))}
            </div>
            <div className="flex flex-col gap-2.5 p-3 sm:p-4">
              <div className="flex justify-between">
                <span className={cn(bar, "w-8")} />
                <span className={cn(bar, "w-14")} />
              </div>
              <span className="pt-2 text-sm font-medium tracking-[-0.03em] sm:text-lg">Products</span>
              <div className="grid grid-cols-2 gap-2">
                {["Lamp", "Chair"].map((p) => (
                  <div key={p} className="flex flex-col gap-1.5 rounded-sm border p-2">
                    <span className="text-[0.625rem] font-medium sm:text-xs">{p}</span>
                    <span className={cn(bar, "w-full")} />
                    <span className={cn(bar, "w-2/3")} />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <figcaption className="type-label text-muted-foreground"><span className="max-sm:hidden">01 </span>Desktop</figcaption>
        </figure>

        <figure className="flex flex-col gap-3">
          <div className="theme-white flex flex-col gap-2 rounded-xl border-4 border-foreground p-2 shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)] sm:p-2.5">
            <span className={cn(bar, "mx-auto w-5")} />
            <span className="pt-1 text-[0.5rem] font-medium sm:text-xs">Products</span>
            {["Lamp", "Chair"].map((p) => (
              <div key={p} className="flex flex-col gap-1 rounded-sm border p-1.5">
                <span className="truncate text-[0.4375rem] font-medium sm:text-[0.625rem]">{p}</span>
                <span className={cn(bar, "w-full")} />
              </div>
            ))}
          </div>
          <figcaption className="type-label text-muted-foreground"><span className="max-sm:hidden">02 </span>Mobile</figcaption>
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
          <figcaption className="type-label"><span className="max-sm:hidden">03 </span>Agents</figcaption>
        </figure>
      </div>
    </div>
  )
}

// Without Headcode every edit is a deploy; with it, everyone edits one draft and you publish once.
export function PublishVisual() {
  const deploys = [
    { who: "anna", what: "fix typo on home" },
    { who: "claude", what: "add walnut chair" },
    { who: "tom", what: "update team photo" },
    { who: "claude", what: "rewrite blog intro" },
  ]
  const edits = [
    { who: "Anna", kind: "Editor", what: "Home · hero text" },
    { who: "Claude", kind: "Agent", what: "Products · new chair" },
    { who: "Tom", kind: "Editor", what: "About · team photo" },
  ]
  const shadow = "shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)]"
  return (
    <div className="theme-blue flex items-center overflow-hidden rounded-lg px-5 py-10 sm:p-10 md:aspect-[5/4] md:p-12">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <div className={cn("theme-black flex flex-col gap-1.5 rounded-md p-4 font-mono text-[0.6875rem] sm:text-xs", shadow)}>
          <p className="pb-1 font-sans type-label text-muted-foreground">Static site · every edit is a deploy</p>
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

        <div className={cn("theme-white flex flex-col gap-4 rounded-md p-4 sm:p-5", shadow)}>
          <div className="flex items-center justify-between">
            <p className="type-label truncate text-muted-foreground"><span className="max-sm:hidden">Headcode · </span>mywebsite.com/admin</p>
            <span className="shrink-0 rounded-full border px-2 py-0.5 text-[0.625rem] whitespace-nowrap">3 changes</span>
          </div>
          <ul className="flex flex-col gap-2.5 text-sm">
            {edits.map((e) => (
              <li key={e.who} className="flex items-center gap-3">
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-[0.625rem] font-medium",
                    e.kind === "Agent" ? "bg-blue text-white" : "bg-foreground text-background"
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
            <span className="rounded-sm border px-3 py-1.5 text-xs whitespace-nowrap">Preview</span>
            <span className="rounded-sm bg-foreground px-3 py-1.5 text-xs font-medium whitespace-nowrap text-background">Publish draft</span>
            <span className="ml-auto flex items-center gap-1.5 self-center text-xs text-muted-foreground max-sm:hidden">
              <span className="size-1.5 rounded-full bg-[#22c55e]" /> One publish, one live version
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

// The Rust core in the middle: AI clients and the admin call it over MCP, the site reads live content,
// Postgres stores it, the auth app issues the tokens.
export function RustVisual() {
  const shadow = "shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)]"
  const chip = "theme-white rounded-full px-3 py-1.5 text-xs whitespace-nowrap"
  return (
    <div className="theme-blue flex items-center overflow-hidden rounded-lg px-5 py-10 sm:p-10 md:aspect-[5/4] md:p-12">
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-2">
          <span className={chip}>Claude · ChatGPT</span>
          <span className={chip}>Your agents</span>
          <span className={chip}>Admin</span>
        </div>
        <span className="font-mono text-[0.6875rem] text-muted-foreground">↓ MCP · OAuth 2.1</span>

        <div className={cn("theme-black flex w-full flex-col gap-4 rounded-md p-5 sm:p-6", shadow)}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-mono text-lg">headcode</span>
            <span className="type-label text-muted-foreground">one Rust binary</span>
          </div>
          <p className="font-mono text-xs text-muted-foreground">axum · rmcp · sqlx</p>
          <dl className="grid grid-cols-3 gap-3 border-t pt-4 text-center">
            {[
              { v: "~1 ms", k: "warm call" },
              { v: "26 MB", k: "memory" },
              { v: "<0.5 s", k: "cold start" },
            ].map((s) => (
              <div key={s.k} className="flex flex-col gap-1">
                <dt className="order-2 text-[0.625rem] text-muted-foreground sm:text-xs">{s.k}</dt>
                <dd className="font-mono text-sm sm:text-base">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <span className="font-mono text-[0.6875rem] text-muted-foreground">↓ ↑</span>
        <div className="grid w-full grid-cols-3 gap-2 text-center text-xs">
          {[
            { name: "Postgres", what: "content" },
            { name: "Better Auth", what: "sign-in" },
            { name: "Next.js", what: "your site" },
          ].map((b) => (
            <div key={b.name} className={cn("theme-white flex flex-col gap-0.5 rounded-md px-2 py-3", shadow)}>
              <span className="font-medium">{b.name}</span>
              <span className="text-muted-foreground">{b.what}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// A few tokens in 1Password, then one prompt: the agent creates the server, sets DNS and deploys.
export function OpsVisual() {
  const shadow = "shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)]"
  const steps = [
    { tool: "hcloud", what: "server create --type cx33" },
    { tool: "coolify mcp", what: "create postgres, 3 apps" },
    { tool: "vercel", what: "dns add mywebsite.com" },
    { tool: "coolify mcp", what: "deploy" },
    { tool: "smoke test", what: "43 of 43 passed" },
  ]
  return (
    <div className="theme-blue flex items-center overflow-hidden rounded-lg px-5 py-10 sm:p-10 md:aspect-[5/4] md:p-12">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <div className={cn("theme-white flex flex-col gap-3 rounded-md p-4 sm:p-5", shadow)}>
          <p className="type-label text-muted-foreground">Connected to Claude Code · tokens in 1Password</p>
          <div className="flex flex-wrap gap-2 text-xs">
            {["Vercel MCP", "hcloud CLI", "Coolify MCP"].map((t) => (
              <span key={t} className="flex items-center gap-1.5 rounded-full border px-3 py-1.5">
                <span className="size-1.5 rounded-full bg-[#22c55e]" /> {t}
              </span>
            ))}
          </div>
        </div>

        <div className={cn("theme-black flex flex-col gap-1.5 rounded-md p-4 font-mono text-[0.6875rem] sm:p-5 sm:text-xs", shadow)}>
          <p className="pb-2 text-muted-foreground">&gt; Put Headcode on my own server, site on mywebsite.com</p>
          {steps.map((s, i) => (
            <p key={i} className="flex gap-3">
              <span className="w-24 shrink-0 text-muted-foreground">{s.tool}</span>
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

// The demo, read-only: the agent reads everything and is refused when it tries to change something.
export function TryVisual() {
  const shadow = "shadow-[0_30px_60px_-30px_oklch(0_0_0/45%)]"
  return (
    <div className="theme-blue flex items-center overflow-hidden rounded-lg px-5 py-10 sm:p-10 md:aspect-[5/4] md:p-12">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <div className={cn("theme-white flex flex-col gap-3 rounded-md p-4 sm:p-5", shadow)}>
          <div className="flex items-center justify-between gap-3">
            <p className="type-label text-muted-foreground">Claude wants to connect</p>
            <span className="rounded-full border px-2.5 py-1 text-xs">Read-only</span>
          </div>
          <p className="text-base font-medium tracking-[-0.02em]">Sign in to Headcode</p>
          <div className="flex gap-2 text-xs">
            <span className="min-w-0 flex-1 truncate rounded-sm border px-3 py-2 text-muted-foreground">you@example.com</span>
            <span className="rounded-sm bg-foreground px-3 py-2 text-background">Continue</span>
          </div>
          <p className="text-xs text-muted-foreground">OAuth with your email address. No API key to copy.</p>
        </div>

        <div className={cn("theme-black flex flex-col gap-2 rounded-md p-4 text-xs sm:p-5 sm:text-sm", shadow)}>
          <p className="flex gap-2 pb-1 text-[#22c55e]">✓ Connected to the Headcode demo</p>
          <p className="text-muted-foreground">&gt; What is on the home page of the demo?</p>
          <p>
            A hero titled “Agentic Web CMS”, a row of logos, five image and text blocks, an image and a closing
            text.
          </p>
          <p className="pt-2 text-muted-foreground">&gt; Change the title to “Hello”.</p>
          <p className="flex gap-2">
            <span className="text-[#f87171]">✕</span>
            <span>Only members of this project can change entries.</span>
          </p>
        </div>
      </div>
    </div>
  )
}
