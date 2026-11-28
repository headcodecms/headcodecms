import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { MobileMenu } from "@/components/mobile-menu"
import { nav } from "@/components/nav"
import { cn } from "@/lib/utils"

export function Header() {
  return (
    <header className="theme-black sticky top-0 z-40">
      <div className="container-page flex h-16 items-center justify-between">
        <Link href="/" className="text-xl font-semibold tracking-[-0.04em]">
          headcode
        </Link>
        <nav className="hidden items-center gap-8 text-[0.9375rem] md:flex">
          {nav.map((l) => (
            <a key={l.label} href={l.href} className="hover:underline hover:underline-offset-4">
              {l.label}
            </a>
          ))}
        </nav>
        <Link href="/#start" className={cn(buttonVariants(), "hidden h-9 rounded-none px-4 text-sm md:inline-flex")}>
          Get started
        </Link>
        <MobileMenu />
      </div>
    </header>
  )
}
