import Image from 'next/image'
import {
  ArrowUp,
  Bookmark,
  CircleUser,
  ExternalLink,
  GripVertical,
  Mic,
  PanelLeft,
  Plus,
  SquarePen,
  Zap,
} from 'lucide-react'

import { cn } from '@/lib/utils'

// Animated product demo below the hero. No JavaScript: the switch is two
// radio inputs, the animation is CSS keyframes in globals.css (.demo / .hd-*).

const PROMPT = 'Change the hero title to “Professional Web CMS for Agents”'
const OLD_TITLE = 'Agentic Web CMS'
const NEW_TITLE = 'Professional Web CMS for Agents'

function Logo({
  name,
  className,
}: {
  name: 'claude' | 'headcode'
  className?: string
}) {
  return (
    <Image
      src={`/logos/${name}.svg`}
      alt=""
      width={24}
      height={24}
      unoptimized
      className={className}
    />
  )
}

function Browser({
  url,
  className,
  children,
}: {
  url: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        'theme-white flex flex-col overflow-hidden rounded-[14px] shadow-[0_40px_80px_-30px_oklch(0_0_0/0.6)]',
        className,
      )}
    >
      <div className="flex h-10 shrink-0 items-center bg-[#e4e4e8] px-3.5">
        <span className="flex gap-1.5" aria-hidden>
          <i className="size-2.5 rounded-full bg-[#ff5f57]" />
          <i className="size-2.5 rounded-full bg-[#febc2e]" />
          <i className="size-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span className="mx-auto flex h-6 w-[52%] items-center justify-center truncate rounded-md bg-black/6 text-[11px] font-medium text-black/60">
          {url}
        </span>
        <span className="w-10" aria-hidden />
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>
    </div>
  )
}

function Typed({
  text,
  type,
  caret,
}: {
  text: string
  type: string
  caret: string
}) {
  return (
    <span className="relative inline-block whitespace-nowrap">
      <span className={cn('block', type)}>{text}</span>
      <span className={cn('hd-caret', caret)} />
    </span>
  )
}

function ClaudeWindow() {
  return (
    <Browser url="claude.ai" className="h-[30rem] md:h-[34rem]">
      <div className="flex h-full flex-col text-[13px] leading-snug">
        <div className="flex h-10 shrink-0 items-center gap-3 border-b px-4 text-xs">
          <PanelLeft className="size-4 opacity-60" />
          <span className="font-medium">
            headcode <span className="ml-1 opacity-50">⌄</span>
          </span>
          <SquarePen className="ml-auto size-4 opacity-60" />
        </div>

        <div className="flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-hidden px-5 py-5">
          <p className="ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-secondary px-4 py-2.5">
            Which pages does the site have?
          </p>
          <div className="flex max-w-[92%] flex-col gap-2">
            <p className="font-mono text-xs text-muted-foreground">
              headcode · entries_list() ✓
            </p>
            <p>
              Connected to your Headcode MCP server. It has /home, /docs,
              /pricing and a blog.
            </p>
          </div>
          <p className="hd-show-34 ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-secondary px-4 py-2.5">
            {PROMPT}
          </p>
          <p className="hd-show-39 flex items-center gap-2 font-mono text-xs text-muted-foreground">
            headcode · entry_update(&quot;home&quot;)
            <span className="grid">
              <span className="hd-run col-start-1 row-start-1">…</span>
              <span className="hd-done col-start-1 row-start-1">✓</span>
            </span>
          </p>
          <p className="hd-show-62">
            Saved to draft and validated against schema. Ready to preview or
            publish.
          </p>
        </div>

        <div className="shrink-0 px-4 pb-4">
          <div className="rounded-2xl border bg-background px-4 pt-3 pb-2.5 shadow-sm">
            <p className="relative h-5 overflow-hidden text-[11px] leading-5 sm:text-[13px]">
              <span className="hd-c-placeholder absolute inset-0 text-muted-foreground">
                Reply to Claude…
              </span>
              <Typed text={PROMPT} type="hd-c-type" caret="hd-c-caret" />
            </p>
            <div className="mt-2 flex items-center justify-between text-muted-foreground">
              <Plus className="size-4" />
              <span className="flex items-center gap-3">
                <span className="text-xs">Claude · OAuth 2.1</span>
                <Mic className="size-4" />
                <span
                  className="flex size-6 items-center justify-center rounded-full border"
                  aria-hidden
                >
                  <ArrowUp className="size-3.5" />
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </Browser>
  )
}

function AdminWindow() {
  return (
    <Browser url="mywebsite.com/admin" className="h-[30rem] md:h-[34rem]">
      <div className="flex h-full flex-col text-[13px]">
        <div className="flex h-11 shrink-0 items-center gap-4 border-b px-4 text-xs">
          <span className="flex items-center gap-2 font-semibold tracking-tight">
            HEADCODE
            <span className="rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-normal text-muted-foreground">
              DRAFT
            </span>
          </span>
          <span className="rounded-full bg-secondary px-3 py-1 font-medium">
            Content
          </span>
          <span className="hidden text-muted-foreground sm:inline">Images</span>
          <span className="hidden text-muted-foreground sm:inline">Publish</span>
          <span className="hidden text-muted-foreground sm:inline">Team</span>
          <span className="ml-auto flex items-center gap-1 text-muted-foreground">
            View site <ExternalLink className="size-3" />
          </span>
          <CircleUser className="size-4 text-muted-foreground" />
        </div>

        <div className="flex flex-col gap-5 p-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              <Bookmark className="size-3.5" />
              Content / <span className="text-foreground">home</span>
            </span>
            <span className="relative">
              <span className="hd-a-press grid text-xs font-medium">
                <span className="hd-a-pub1 col-start-1 row-start-1 rounded-md border px-3 py-1.5 text-center text-muted-foreground">
                  Publish
                </span>
                <span className="hd-a-pub2 col-start-1 row-start-1 rounded-md bg-foreground px-3 py-1.5 text-center text-background">
                  Published ✓
                </span>
              </span>
              <svg
                viewBox="0 0 24 24"
                className="hd-a-cursor absolute top-1/2 left-1/2 size-5 drop-shadow"
                aria-hidden
              >
                <path
                  d="M4 2l16 9.5-7 1.5-3.5 7z"
                  fill="black"
                  stroke="white"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">Hero title</span>
            <span className="hd-a-field grid rounded-md border bg-background px-3 py-2 text-base font-medium tracking-tight">
              <span className="col-start-1 row-start-1">
                <span className="hd-a-old relative">
                  {OLD_TITLE}
                  <span className="hd-caret hd-a-oldcaret" />
                </span>
              </span>
              <span className="col-start-1 row-start-1">
                <Typed text={NEW_TITLE} type="hd-a-type" caret="hd-a-caret" />
              </span>
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">Lead</span>
            <span className="truncate rounded-md border bg-background px-3 py-2 text-xs text-muted-foreground">
              Single-tenant Rust MCP CMS built on mstack with PostgreSQL…
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">Sections</span>
            <ul className="divide-y rounded-md border text-xs">
              {[
                'Hero',
                'Built with',
                'Schema as code',
                '22 MCP tools',
                'OAuth 2.1 auth',
              ].map((s) => (
                <li key={s} className="flex items-center gap-2.5 px-3 py-2">
                  <GripVertical className="size-3.5 text-muted-foreground" />
                  {s}
                </li>
              ))}
              <li className="flex items-center gap-1.5 px-3 py-2 text-muted-foreground">
                <Plus className="size-3.5" /> Add section
              </li>
            </ul>
          </div>
        </div>
      </div>
    </Browser>
  )
}

function Wire({
  way,
  label,
  call,
}: {
  way: 'claude' | 'admin'
  label: string
  call: string
}) {
  return (
    <div
      className={`demo-only-${way} relative flex h-40 items-center justify-center md:h-auto md:self-stretch`}
      aria-hidden
    >
      <span className="hd-line" />
      <span className="hd-spark-track">
        <span className="hd-spark" />
      </span>
      <span className="relative">
        <span className="hd-node relative flex items-center gap-2 rounded-full bg-white/12 px-5 py-2 font-mono text-base font-medium text-white ring-1 ring-white/35 backdrop-blur-md">
          {label}
        </span>
        <span className="absolute top-full left-1/2 mt-3 -translate-x-1/2 rounded-sm bg-background px-1.5 font-mono text-[11px] whitespace-nowrap text-white/70">
          {call}
        </span>
      </span>
    </div>
  )
}

function Site({ way }: { way: 'claude' | 'admin' }) {
  return (
    <div className={`demo-only-${way} flex flex-col`}>
      <Browser url="mywebsite.com" className="hd-site h-[24rem] md:h-[28rem]">
        <div className="flex h-full flex-col text-[11px]">
          <div className="flex h-9 shrink-0 items-center justify-between border-b px-4">
            <span className="text-xs font-semibold tracking-tight">HEADCODE</span>
            <span className="flex gap-3 text-muted-foreground">
              <span>Blog</span>
              <span>Docs</span>
              <span>Pricing</span>
              <span>Admin</span>
            </span>
          </div>
          <div className="flex flex-col items-start gap-3 px-5 pt-7 pb-6">
            <span className="flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 font-mono text-[10px] text-muted-foreground">
              <Zap className="size-2.5" /> Built on mstack
            </span>
            <p className="grid text-[28px] leading-[1.05] font-bold tracking-[-0.04em]">
              <span className="hd-site-old col-start-1 row-start-1">
                {OLD_TITLE}
              </span>
              <span className="hd-site-new col-start-1 row-start-1">
                <span className="hd-site-flash">{NEW_TITLE}</span>
              </span>
            </p>
            <p className="max-w-[34ch] text-xs leading-relaxed text-muted-foreground">
              Turn a Next.js site into a real CMS. Agents draft through MCP,
              editors review in /admin, and publishing refreshes live pages
              without a redeploy.
            </p>
            <div className="flex gap-2 pt-1">
              <span className="rounded-full bg-foreground px-3 py-1.5 font-medium text-background">
                Getting Started →
              </span>
              <span className="rounded-full border px-3 py-1.5">Open Admin</span>
            </div>
          </div>
          <div className="flex flex-col items-center gap-2 border-y px-4 py-4">
            <span className="font-mono text-[9px] tracking-widest text-muted-foreground">
              BUILT WITH
            </span>
            <span className="flex gap-3 text-[10px] font-medium text-muted-foreground">
              <span>Rust</span>
              <span>PostgreSQL</span>
              <span>MCP</span>
              <span>Next.js</span>
              <span>Vercel</span>
            </span>
          </div>
          <div className="flex flex-col items-center gap-3 px-4 py-5">
            <span className="font-mono text-[9px] tracking-widest text-muted-foreground">
              LOCAL MEDIA + IMAGE OPT
            </span>
            <span className="grid w-full max-w-[22rem] grid-cols-4 gap-1.5">
              {Array.from({ length: 8 }, (_, i) => (
                <span key={i} className="aspect-square rounded-sm bg-black/8" />
              ))}
            </span>
          </div>
        </div>
      </Browser>
    </div>
  )
}

const ways = [
  {
    way: 'claude',
    logo: 'claude',
    title: 'Ask your AI',
    sub: 'Claude, OpenCode, ChatGPT · via MCP',
  },
  {
    way: 'admin',
    logo: 'headcode',
    title: 'Edit by hand',
    sub: 'Headcode Admin · same MCP tools',
  },
] as const

export function HeroDemo({ id }: { id: string }) {
  return (
    <figure className="demo flex flex-col gap-12">
      <div className="flex flex-col items-center gap-5">
        <p className="type-label text-muted-foreground">
          One site. Two ways to edit it.
        </p>
        <div className="grid w-full max-w-xl grid-cols-2 gap-1 rounded-2xl bg-white/10 p-1.5 ring-1 ring-white/20">
          {ways.map((w) => (
            <label
              key={w.way}
              htmlFor={`${id}-${w.way}`}
              className={`demo-switch-${w.way} flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/10 sm:px-4`}
            >
              <Logo name={w.logo} className="size-7 shrink-0 sm:size-8" />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium tracking-[-0.02em] sm:text-base">
                  {w.title}
                </span>
                <span className="hidden truncate text-xs opacity-70 sm:block">
                  {w.sub}
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>

      <input
        type="radio"
        id={`${id}-claude`}
        name={`demo-${id}`}
        className="demo-tab-claude sr-only"
        defaultChecked
      />
      <input
        type="radio"
        id={`${id}-admin`}
        name={`demo-${id}`}
        className="demo-tab-admin sr-only"
      />

      <div className="demo-stage grid grid-cols-[minmax(0,1fr)] items-center pt-8 md:grid-cols-[minmax(0,6fr)_minmax(9rem,2fr)_minmax(0,5fr)]">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]">
          <label
            htmlFor={`${id}-admin`}
            className="hd-card hd-card-admin min-w-0"
          >
            <AdminWindow />
          </label>
          <label
            htmlFor={`${id}-claude`}
            className="hd-card hd-card-claude min-w-0"
          >
            <ClaudeWindow />
          </label>
        </div>
        <Wire way="claude" label="Headcode MCP" call="entry_update()" />
        <Wire way="admin" label="Headcode MCP" call="entry_update()" />
        <Site way="claude" />
        <Site way="admin" />
      </div>
    </figure>
  )
}
