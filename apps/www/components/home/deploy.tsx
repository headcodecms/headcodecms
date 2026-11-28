import Link from "next/link"
import { Database, Globe, Image as ImageIcon, Laptop, RefreshCw, ShieldCheck, Zap } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { SectionHead } from "@/components/section-head"
import { cn } from "@/lib/utils"

// Where Headcode v4 runs: Uncloud (Rust + embedded Turso on a small ARM server) paired with Vercel for Next.js,
// or 100% self-hosted on your own server. Local starts in one command with no Docker.

const included = [
  { icon: Zap, title: "Fast everywhere", text: "Next.js caches live pages at the edge and refreshes them on signed webhooks." },
  { icon: ImageIcon, title: "Images optimized", text: "Originals stay in your backend /media volume; Vercel Image Optimization sizes them per screen." },
  { icon: Database, title: "Zero database cluster", text: "One embedded Turso .db file per site in ~8 MB RAM. Back up with single-file VACUUM INTO." },
  { icon: RefreshCw, title: "Instant revalidation", text: "Publish triggers an HMAC-signed POST to /api/revalidate. No redeploy needed." },
  { icon: Globe, title: "WireGuard mesh + HTTPS", text: "Uncloud handles Caddy HTTPS and container routing in ~70 MiB RAM." },
  { icon: ShieldCheck, title: "5-layer agent patching", text: "Daily cargo audit + trivy + unattended-upgrades keep OS, crates and DB current." },
]

const selfHostedNotes = [
  "One €4 ARM64 server holds 100+ isolated mstack services",
  "Single-file VACUUM INTO backups → encrypted restic to S3",
  "Move a site + .db file across hosts over WireGuard, zero DNS wait",
]

function VercelLogo() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path d="M12 3l10 18H2z" fill="currentColor" />
    </svg>
  )
}

const platforms = [
  { name: "Uncloud & Vercel", logo: <VercelLogo />, status: "Recommended", href: "/docs/install/vercel" },
  { name: "Local", logo: <Laptop className="size-5" aria-hidden />, status: "No Docker", href: "/docs/install/local" },
]

export function Deploy() {
  return (
    <section id="deploy" className="theme-black section-y">
      <div className="container-page flex flex-col gap-[var(--section-block)]">
        <SectionHead
          label="Hosting"
          title={
            <>
              Lean self-hosted core. <em>Edge</em> frontend.
            </>
          }
        >
          <p className="type-lead max-w-[40rem] text-muted-foreground">
            One Rust binary with embedded Turso runs on your laptop, on a €4 ARM64 server via Uncloud, or alongside a
            standalone Next.js container. No Kubernetes, no shared Postgres cluster, no vendor lock-in.
          </p>
        </SectionHead>

        <div className="grid gap-4 lg:grid-cols-5">
          <article className="theme-white flex flex-col gap-10 rounded-lg p-6 sm:p-10 lg:col-span-3">
            <header className="flex flex-col gap-2">
              <p className="type-label text-muted-foreground">Recommended · Uncloud + Vercel</p>
              <h3 className="type-h2">Best of both worlds</h3>
              <p className="type-body text-muted-foreground">
                Run the Rust MCP backend and shared Better Auth on a small ARM64 server with Uncloud, and serve your
                Next.js frontend globally on Vercel with Image Optimization and instant cache revalidation.
              </p>
            </header>

            <ul className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
              {included.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-blue text-white">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="font-medium">{title}</span>
                    <span className="text-[0.9375rem] leading-snug text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-auto grid gap-3 border-t pt-8 sm:grid-cols-2">
              {platforms.map((p) => (
                <Link
                  key={p.name}
                  href={p.href}
                  className={cn(
                    buttonVariants({ variant: p.name === "Local" ? "outline" : "default" }),
                    "h-14 justify-between rounded-none px-5 text-base"
                  )}
                >
                  <span className="flex items-center gap-3">
                    {p.logo}
                    {p.name}
                  </span>
                  <span className="flex items-center gap-3 text-xs font-normal opacity-70">
                    {p.status} <span aria-hidden>→</span>
                  </span>
                </Link>
              ))}
            </div>
          </article>

          <article className="flex flex-col gap-10 rounded-lg border p-6 sm:p-10 lg:col-span-2">
            <header className="flex flex-col gap-2">
              <p className="type-label text-muted-foreground">100% Self-hosted</p>
              <h3 className="type-h2">Your own server</h3>
              <p className="type-body text-muted-foreground">
                Run backend, bundled Better Auth (`--profile with-auth`) and standalone Next.js with Docker Compose or
                Uncloud. Nothing leaves your infrastructure.
              </p>
            </header>

            <ul className="flex flex-col gap-3">
              {selfHostedNotes.map((j) => (
                <li key={j} className="flex items-start gap-3">
                  <span className="mt-1.5 size-3 shrink-0 rounded-full border-2 border-foreground/50" aria-hidden />
                  <span>{j}</span>
                </li>
              ))}
            </ul>

            <p className="type-body text-muted-foreground">
              Full control, own data, predictable €4–€10 monthly server bills, and MIT open source forever.
            </p>

            <Link
              href="/docs/install/self-hosted"
              className={cn(buttonVariants({ variant: "outline" }), "mt-auto h-14 justify-between rounded-none px-5 text-base")}
            >
              Guide: Self-hosting <span aria-hidden>→</span>
            </Link>
          </article>
        </div>

        <p className="max-w-[48rem] text-sm text-muted-foreground">
          In our tests, single-writer embedded Turso trades ~1–2 seconds of container swap during backend deploys for
          dramatic simplicity and isolation. Cached Next.js frontends never notice.
        </p>
      </div>
    </section>
  )
}
