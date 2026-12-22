import Image from "next/image"
import { Panel } from "@/components/home/feature-visuals"
import { cn } from "@/lib/utils"

// Visuals for the features page. All sit in the blue panel with a white card.

const dot = (color: string) => <span className={cn("size-1.5 shrink-0 rounded-full", color)} />

export function TwoWaysVisual() {
  return (
    <Panel>
      <div className="flex flex-col gap-5 text-sm">
        <div className="flex items-start gap-3">
          <Image src="/logos/claude.svg" alt="" width={24} height={24} unoptimized className="mt-1 size-6" />
          <p className="rounded-lg bg-foreground/[0.06] px-3.5 py-2.5">Set the walnut chair to €289</p>
        </div>
        <div className="flex items-start gap-3">
          <span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-foreground text-[0.625rem] font-medium text-background">
            A
          </span>
          <div className="flex flex-1 flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">Price</span>
            <span className="rounded-sm border px-3 py-2">
              €289<span className="ml-0.5 inline-block h-4 w-px translate-y-0.5 bg-foreground" aria-hidden />
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between border-t pt-4 text-xs">
          <span className="font-medium">Walnut chair · €289</span>
          <span className="flex items-center gap-1.5 text-muted-foreground">{dot("bg-blue")} Saved to draft</span>
        </div>
      </div>
    </Panel>
  )
}

export function RolesVisual() {
  const people = [
    { initial: "M", name: "Owner", note: "id: usr_9f2a… · no email in DB", role: "Admin" },
    { initial: "A", name: "Anna", note: "id: usr_4b1c… · redeemed invite", role: "Editor" },
    { initial: "C", name: "Claude", note: "OAuth 2.1 · acting as Anna", role: "Editor", agent: true },
    { initial: "T", name: "Tom", note: "one-time invite link · 24h", role: "Invited" },
  ]
  return (
    <Panel>
      <div className="flex flex-col gap-4 text-sm">
        <p className="type-label text-muted-foreground">Privacy-first access control</p>
        <ul className="flex flex-col gap-3">
          {people.map((p) => (
            <li key={p.name} className="flex items-center gap-3">
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full text-[0.625rem] font-medium",
                  p.agent ? "bg-blue text-white" : "bg-foreground text-background"
                )}
              >
                {p.initial}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">{p.name}</span>
                <span className="truncate font-mono text-[11px] text-muted-foreground">{p.note}</span>
              </span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs",
                  p.role === "Invited" ? "border text-muted-foreground" : "bg-foreground text-background"
                )}
              >
                {p.role}
              </span>
            </li>
          ))}
        </ul>
        <p className="rounded-sm bg-foreground/[0.06] px-3 py-2.5 text-xs text-muted-foreground">
          The CMS stores only anonymous user IDs and hashed one-time invites. No email table to leak.
        </p>
      </div>
    </Panel>
  )
}

export function StructureVisual() {
  const fields = [
    { label: "Name", value: "Walnut chair" },
    { label: "Material", value: "Walnut ▾" },
    { label: "Price", value: "€289" },
  ]
  return (
    <Panel>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] items-center gap-5 text-sm">
        <div className="flex flex-col gap-3">
          {fields.map((f) => (
            <div key={f.label} className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">{f.label}</span>
              <span className="truncate rounded-sm border px-2.5 py-1.5">{f.value}</span>
            </div>
          ))}
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Photo</span>
            <span className="h-10 rounded-sm bg-[repeating-linear-gradient(135deg,var(--border)_0_6px,transparent_6px_12px)]" />
          </div>
        </div>
        <div className="flex flex-col gap-2 rounded-md border p-3">
          <span className="aspect-square rounded-sm bg-[#8a6248]" />
          <span className="font-medium">Walnut chair</span>
          <span className="text-xs text-muted-foreground">Walnut · handmade</span>
          <span className="text-sm">€289</span>
        </div>
      </div>
    </Panel>
  )
}

export function ImagesVisual() {
  const sizes = [
    { screen: "Phone", width: "640 px", kb: 38 },
    { screen: "Tablet", width: "1280 px", kb: 96 },
    { screen: "Desktop", width: "1920 px", kb: 184 },
  ]
  return (
    <Panel>
      <div className="flex flex-col gap-5 text-sm">
        <div className="flex items-center gap-3 rounded-sm border border-dashed p-3">
          <span className="size-10 shrink-0 rounded-sm bg-[#8a6248]" />
          <span className="flex flex-1 flex-col">
            <span className="font-medium">walnut-chair.jpg</span>
            <span className="text-xs text-muted-foreground">Original from the camera</span>
          </span>
          <span className="font-mono text-xs">6.2 MB</span>
        </div>
        <p className="type-label text-muted-foreground">What visitors download</p>
        <ul className="flex flex-col gap-3">
          {sizes.map((s) => (
            <li key={s.screen} className="grid grid-cols-[4.5rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-xs">
              <span className="font-medium">{s.screen}</span>
              <span className="h-2 rounded-full bg-foreground/10">
                <span className="block h-full rounded-full bg-blue" style={{ width: `${(s.kb / 184) * 100}%` }} />
              </span>
              <span className="text-right font-mono">{s.kb} KB</span>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  )
}

export function SpeedVisual() {
  const rows = [
    { label: "Animated landing page", s: 3.8 },
    { label: "Client-rendered app", s: 2.3 },
    { label: "Headcode, static", s: 0.4, us: true },
  ]
  return (
    <Panel>
      <div className="flex flex-col gap-5 text-sm">
        <p className="type-label text-muted-foreground">Time until the page is usable</p>
        <ul className="flex flex-col gap-4">
          {rows.map((r) => (
            <li key={r.label} className="flex flex-col gap-1.5">
              <span className="flex justify-between text-xs">
                <span className={cn(r.us && "font-medium")}>{r.label}</span>
                <span className="font-mono">{r.s} s</span>
              </span>
              <span className="h-2.5 rounded-full bg-foreground/10">
                <span
                  className={cn("block h-full rounded-full", r.us ? "bg-blue" : "bg-foreground/35")}
                  style={{ width: `${(r.s / 3.8) * 100}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">Same content, built three ways. Example values.</p>
      </div>
    </Panel>
  )
}

export function OwnershipVisual() {
  const accounts = [
    { name: "GitHub", what: "Your code & schema" },
    { name: "Uncloud (ARM64)", what: "Rust backend + PostgreSQL" },
    { name: "Better Auth", what: "Shared OAuth 2.1 login" },
    { name: "Next.js", what: "Self-hosted or Vercel" },
  ]
  return (
    <Panel>
      <div className="flex flex-col gap-4 text-sm">
        <p className="type-label text-muted-foreground">Yours, not rented</p>
        <ul className="flex flex-col">
          {accounts.map((a) => (
            <li key={a.name} className="flex items-center justify-between border-b py-2.5 last:border-b-0">
              <span className="font-medium">{a.name}</span>
              <span className="text-muted-foreground">{a.what}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between rounded-sm bg-foreground px-4 py-3 text-background">
          <span>Headcode &amp; mstack</span>
          <span className="font-mono">€0 · MIT</span>
        </div>
      </div>
    </Panel>
  )
}
