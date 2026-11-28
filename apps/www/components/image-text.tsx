import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// Block: image on one side, tagline + title + text + CTA on the other.
// Extra content (for example an example box) goes in children, below the text.
export function ImageText({
  id,
  theme = "theme-white",
  imageSide = "left",
  image,
  tagline,
  title,
  text,
  cta,
  allFeatures = true,
  children,
}: {
  id?: string
  theme?: string
  imageSide?: "left" | "right"
  image: React.ReactNode
  tagline: string
  title: React.ReactNode
  text: React.ReactNode
  cta?: { label: string; href: string }
  allFeatures?: boolean
  children?: React.ReactNode
}) {
  return (
    <section id={id} className={cn(theme, "section-y")}>
      <div className="container-page grid items-center gap-12 md:grid-cols-12 md:gap-16">
        <div className={cn("md:col-span-7", imageSide === "right" && "md:order-2")}>{image}</div>
        <div className="flex flex-col gap-6 md:col-span-5">
          <p className="type-label text-muted-foreground">{tagline}</p>
          <h2 className="type-h2">{title}</h2>
          <div className="type-body flex flex-col gap-4 text-muted-foreground">{text}</div>
          {children}
          {(cta || allFeatures) && (
            <div className="flex flex-wrap items-center gap-6 pt-2">
              {cta && (
                <Link href={cta.href} className={cn(buttonVariants(), "h-12 rounded-none px-6 text-base")}>
                  {cta.label}
                </Link>
              )}
              {allFeatures && (
                <Link href="/features" className="text-base underline underline-offset-4">
                  All features
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
