import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function CTA() {
  return (
    <section id="start" className="theme-blue section-y">
      <div className="container-page flex flex-col gap-12">
        <h2 className="type-display max-w-[16ch]">
          Your website deserves a <em>real</em> CMS.
        </h2>
        <div className="grid gap-8 md:grid-cols-12 md:items-center">
          <p className="type-lead text-muted-foreground md:col-span-6">
            Your coding agent sets it up. You answer a few questions.
          </p>
          <div className="flex md:col-span-6 md:justify-end">
            <Link href="/docs" className={cn(buttonVariants(), "h-12 rounded-none px-6 text-base")}>
              Get started
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
