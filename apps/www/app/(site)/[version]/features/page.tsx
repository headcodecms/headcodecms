import type { Metadata } from "next"
import {
  ImagesVisual,
  OwnershipVisual,
  RolesVisual,
  SpeedVisual,
  StructureVisual,
  TwoWaysVisual,
} from "@/components/features/visuals"
import { AgentsVisual, PublishVisual, RustVisual, SearchVisual } from "@/components/home/feature-visuals"
import { CTA } from "@/components/home/cta"
import { ImageText } from "@/components/image-text"
import { PageHeader } from "@/components/page-header"

export const metadata: Metadata = {
  title: "Features · Headcode CMS",
  description: "What your website gets with Headcode, explained for the people who run it.",
}

// Each feature: the problem people know, what Headcode does, and a short example from real life.
const features = [
  {
    id: "editing",
    tagline: "Editing",
    title: <>Edit by prompt, <em>or by hand</em>.</>,
    image: <TwoWaysVisual />,
    problem: "On most websites, changing one sentence means a message to a developer and days of waiting. Or someone learns a complicated admin they open twice a year.",
    solution: "With Headcode, everyone picks the way that suits them. Some edit in a simple admin, others just ask Claude or ChatGPT. Both change the same content, with the same rules.",
    example: "Anna types the new opening hours in the admin. Ten minutes later, Claude adds the summer sale banner. Same page, same draft.",
  },
  {
    id: "publishing",
    tagline: "Publishing",
    title: <>One draft. <em>One</em> publish.</>,
    image: <PublishVisual />,
    problem: "When every change goes live on its own, nobody knows what is online. With agents editing too, that happens fast.",
    solution: "People and agents work on one draft. You check it with a preview link, exactly as visitors will see it, and publish everything in one step. Every publish keeps a snapshot, so you can roll back.",
    example: "Claude prepared three product pages overnight. In the morning you open the preview link, fix one price and publish.",
  },
  {
    id: "roles",
    tagline: "Roles",
    title: <>Everyone gets <em>the right</em> keys.</>,
    image: <RolesVisual />,
    problem: "Shared passwords, or everyone allowed to change everything. That is how websites break.",
    solution: "Everyone signs in with their own account. Admins decide per project who is an editor. An agent never gets more rights than the person who connected it.",
    example: "You tell Claude: make anna@mywebsite.com an editor. Anna signs in and starts writing. No screen to find, no password to share.",
  },
  {
    id: "structure",
    tagline: "Structured content",
    title: <>Fields, not <em>one big</em> text box.</>,
    image: <StructureVisual />,
    problem: "In many systems a page is one big text field. Paste something from Word, and the layout falls apart.",
    solution: "Headcode knows what a product, an article or a team member is. Editors fill in clear fields, the design does the rest. Every field has a description, so agents get it right the first time, and the backend checks every change against the schema.",
    example: "A new chair needs a name, a material, a price and a photo. It looks like every other product, automatically.",
  },
  {
    id: "images",
    tagline: "Images",
    title: <>Upload once. <em>Sharp</em> everywhere.</>,
    image: <ImagesVisual />,
    problem: "One photo straight from the camera can weigh more than the rest of the page. On a phone, visitors wait.",
    solution: "Upload the original. Visitors get the right size for their screen, compressed and in a modern format.",
    example: "A 6 MB photo arrives on a phone as a few dozen kilobytes. Same picture, no waiting.",
  },
  {
    id: "speed",
    tagline: "Performance",
    title: <>Fast <em>without</em> trying.</>,
    image: <SpeedVisual />,
    problem: "Slow pages lose visitors, and search engines rank them lower. Making a site fast usually takes an expert.",
    solution: "Headcode prepares every page in advance and refreshes it only when you publish. Behind it, a small Rust backend answers in milliseconds. No plugins, no tuning.",
    example: "A visitor in Vienna and one in New York get the same page in the same blink.",
  },
  {
    id: "seo",
    tagline: "SEO and GEO",
    title: <>Found by Google <em>and by AI</em>.</>,
    image: <SearchVisual />,
    problem: "A website nobody finds doesn't help. And more and more people ask ChatGPT instead of searching.",
    solution: "Every page comes with clean titles, descriptions, a sitemap and structured data. Search engines rank it, and AI assistants understand it well enough to recommend you.",
    example: "Someone asks an assistant for a furniture maker nearby. Your site says clearly what you do, so it can be the answer.",
  },
  {
    id: "agents",
    tagline: "Made for agents",
    title: <>Ready for the <em>third</em> visitor.</>,
    image: <AgentsVisual />,
    problem: "First people came on desktops, then on phones. Now AI agents visit your site, read it and act on it.",
    solution: "Every page is also available as clean Markdown, your site is listed in llms.txt, and agents can edit over MCP with the rights you give them.",
    example: "An assistant compares three shops for a customer. Yours is the one it can read without guessing.",
  },
  {
    id: "rust",
    tagline: "Built in Rust",
    title: <>A small core, <em>built to last</em>.</>,
    image: <RustVisual />,
    problem: "Most CMSs are big applications with plugins, caches and a server that needs care. With agents calling them all day, every slow or unsafe part shows.",
    solution: "The heart of Headcode is one Rust binary. It stores content in Postgres, speaks MCP, checks every token and every write. It needs little memory, starts in under half a second and runs the same everywhere.",
    example: "The same backend runs on your laptop with its own Postgres, as a function on Vercel and as a container on your server.",
  },
  {
    id: "ownership",
    tagline: "Open source",
    title: <>Yours. <em>No</em> license fees.</>,
    image: <OwnershipVisual />,
    problem: "Website platforms rent you a site. Prices go up with every editor, and leaving means starting over.",
    solution: "Headcode is open source under the MIT license. Code and content live in your own accounts or on your own server, and the free plans of Vercel and Neon are enough for most websites.",
    example: "Want to move from Vercel to your own server? Same code, same Postgres. Nobody to ask.",
  },
]

export default function Page() {
  return (
    <>
      <PageHeader
        label="Features"
        title={
          <>
            What your website <em>gets</em>.
          </>
        }
        lead="Ten things that make the difference between a website you put up once and one you can run for years. Explained by the problem they solve."
      />

      {features.map((f, i) => (
        <ImageText
          key={f.id}
          id={f.id}
          theme={i % 2 ? "theme-gray" : "theme-white"}
          imageSide={i % 2 ? "right" : "left"}
          image={f.image}
          tagline={`${String(i + 1).padStart(2, "0")} · ${f.tagline}`}
          title={f.title}
          text={
            <>
              <p>{f.problem}</p>
              <p className="text-foreground">{f.solution}</p>
            </>
          }
          allFeatures={false}
        >
          <figure className="flex flex-col gap-1.5 border-l-2 border-blue pl-4">
            <figcaption className="type-label text-muted-foreground">In practice</figcaption>
            <p className="type-body">{f.example}</p>
          </figure>
        </ImageText>
      ))}

      <CTA />
    </>
  )
}
