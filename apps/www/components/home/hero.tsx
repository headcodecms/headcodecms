import { SiGithub } from "react-icons/si"
import { buttonVariants } from "@/components/ui/button"
import { HeroDemo } from "@/components/home/hero-demo"
import { WhichCms } from "@/components/home/which-cms"
import { repoUrl } from "@/lib/docs"
import { cn } from "@/lib/utils"

const facts = ["Free and open source", "Cloud or self-hosted"]

export function Hero() {
  return (
    <section className="theme-blue">
      <div className="container-page pt-20 pb-20 md:pt-32 md:pb-24">
        <div className="flex flex-col gap-12">
          <div className="flex flex-col gap-8">
            <ul className="type-label flex flex-wrap gap-2">
              {facts.map((f) => (
                <li key={f} className="rounded-full bg-foreground/15 px-3 py-1">
                  {f}
                </li>
              ))}
              <li className="flex">
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Headcode CMS on GitHub"
                  className="flex items-center px-1.5 opacity-80 hover:opacity-100"
                >
                  <SiGithub className="size-5" aria-hidden />
                </a>
              </li>
            </ul>
            <h1 className="type-display max-w-[14ch]">
              You vibe-coded your website. Now give it a <em>real</em> CMS.
            </h1>
          </div>
          <div className="grid gap-8 md:grid-cols-12 md:items-end">
            <p className="type-lead text-muted-foreground md:col-span-6">
              Headcode turns your static website into a fast content platform with a small Rust core. Agents edit it over
              MCP, your team in a simple admin. Every line is yours.
            </p>
            <div className="flex flex-wrap gap-3 md:col-span-6 md:justify-end">
              <a href="#start" className={cn(buttonVariants(), "h-12 rounded-none px-6 text-base")}>
                Start with a prompt
              </a>
              <a href="#story" className={cn(buttonVariants({ variant: "outline" }), "h-12 rounded-none px-6 text-base")}>
                Read the story
              </a>
            </div>
          </div>
          <WhichCms />
        </div>
      </div>
      <div className="theme-blue-light pt-16 pb-20 md:pt-20 md:pb-28">
        <div className="container-page">
          <HeroDemo id="hero" />
        </div>
      </div>
    </section>
  )
}
