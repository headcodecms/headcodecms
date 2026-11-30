import Link from 'next/link'
import * as React from 'react'
import { SiGithub } from 'react-icons/si'

import { getDataHeadcodeAttribute } from '@/app/(site)/_lib/headcode'
import { ArticleList } from '@/components/home/article-list'
import { Deploy } from '@/components/home/deploy'
import {
  AgentsVisual,
  EuComplianceVisual,
  OpsVisual,
  PublishVisual,
  RustVisual,
  SearchVisual,
  TryVisual,
} from '@/components/home/feature-visuals'
import { HeroDemo } from '@/components/home/hero-demo'
import { Scope } from '@/components/home/scope'
import { Stack } from '@/components/home/stack'
import { Story } from '@/components/home/story'
import { WhichCms } from '@/components/home/which-cms'
import { ImageText } from '@/components/image-text'
import { buttonVariants } from '@/components/ui/button'
import { defaultFeatureRows, defaultHomeHero } from '@/headcode/defaults'
import type { FeatureRowData, HomeHeroData } from '@/headcode/sections'
import type { ServiceEntryBundle, ServiceSection } from '@/headcode/types'
import { renderAccent, stripAccent, type Article } from '@/lib/articles'
import { repoUrl } from '@/lib/docs'
import { cn } from '@/lib/utils'

const visuals: Record<string, React.ReactNode> = {
  try: <TryVisual />,
  agents: <AgentsVisual />,
  search: <SearchVisual />,
  publish: <PublishVisual />,
  rust: <RustVisual />,
  ops: <OpsVisual />,
  eu: <EuComplianceVisual />,
}

/** Renders inline `[label](https://...)` or `[label](/path)` links inside CMS plain-text copy. */
const renderInlineLinks = (text: string): React.ReactNode => {
  const parts = text.split(/(\[[^\]]+\]\((?:https?:\/\/|\/)[^)]+\))/g)
  return (
    <p>
      {parts.map((part, index) => {
        const match = /^\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)]+)\)$/.exec(part)
        if (!match) return <React.Fragment key={index}>{part}</React.Fragment>
        const [, label, href] = match
        if (href.startsWith('/')) {
          return (
            <Link
              key={index}
              href={href}
              className="text-foreground underline underline-offset-4"
            >
              {label}
            </Link>
          )
        }
        return (
          <a
            key={index}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground underline underline-offset-4"
          >
            {label}
          </a>
        )
      })}
    </p>
  )
}

const CmsHero = ({
  data,
  headcode,
}: {
  data: HomeHeroData
  headcode?: string
}) => (
  <section className="theme-blue" data-headcode={headcode}>
    <div className="container-page pt-20 pb-20 md:pt-32 md:pb-24">
      <div className="flex flex-col gap-12">
        <div className="flex flex-col gap-8">
          <ul className="type-label flex flex-wrap gap-2">
            {(data.facts ?? []).map((f) => (
              <li
                key={f.label}
                className="rounded-full bg-foreground/15 px-3 py-1"
              >
                {f.label}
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
            {renderAccent(data.title)}
          </h1>
        </div>
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <p className="type-lead text-muted-foreground md:col-span-7">
            {data.description}
          </p>
          <div className="flex flex-wrap gap-3 md:col-span-5 md:justify-end">
            {data.primaryButton?.title && data.primaryButton?.url ? (
              <Link
                href={data.primaryButton.url}
                className={cn(
                  buttonVariants(),
                  'h-12 rounded-none px-6 text-base',
                )}
              >
                {data.primaryButton.title}
              </Link>
            ) : null}
            {data.secondaryButton?.title && data.secondaryButton?.url ? (
              data.secondaryButton.url.startsWith('#') ? (
                <a
                  href={data.secondaryButton.url}
                  className={cn(
                    buttonVariants({ variant: 'outline' }),
                    'h-12 rounded-none px-6 text-base',
                  )}
                >
                  {data.secondaryButton.title}
                </a>
              ) : (
                <Link
                  href={data.secondaryButton.url}
                  className={cn(
                    buttonVariants({ variant: 'outline' }),
                    'h-12 rounded-none px-6 text-base',
                  )}
                >
                  {data.secondaryButton.title}
                </Link>
              )
            ) : null}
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

export const HomeView = ({
  bundle,
  articles,
}: {
  bundle: ServiceEntryBundle | null
  articles: Article[]
}) => {
  const heroSection = bundle?.sections.find((s) => s.name === 'home-hero')
  const heroData =
    (heroSection?.data as HomeHeroData | undefined) ??
    (defaultHomeHero.data as HomeHeroData)

  const featureSections = bundle?.sections.filter(
    (s) => s.name === 'feature-row',
  )
  const rows: { data: FeatureRowData; headcode?: string; key: string }[] =
    featureSections && featureSections.length > 0 && bundle
      ? featureSections.map((s) => ({
          data: s.data as FeatureRowData,
          headcode: getDataHeadcodeAttribute(bundle.entry, s),
          key: s._id,
        }))
      : defaultFeatureRows.map((s, i) => ({
          data: s.data as FeatureRowData,
          key: `default-row-${i}`,
        }))

  return (
    <>
      <CmsHero
        data={heroData}
        headcode={
          bundle && heroSection
            ? getDataHeadcodeAttribute(bundle.entry, heroSection)
            : undefined
        }
      />
      <Stack />
      <Story />
      {rows.map(({ data, headcode, key }) => (
        <div key={key} data-headcode={headcode}>
          <ImageText
            id={data.anchor || undefined}
            theme={
              (data.theme as
                | 'theme-white'
                | 'theme-gray'
                | 'theme-black'
                | 'theme-blue') || 'theme-white'
            }
            imageSide={(data.imageSide as 'left' | 'right') || 'right'}
            image={visuals[data.visual] ?? <TryVisual />}
            tagline={data.tagline}
            title={renderAccent(data.title)}
            text={renderInlineLinks(data.text)}
            cta={
              data.cta?.title && data.cta?.url
                ? { label: data.cta.title, href: data.cta.url }
                : undefined
            }
            allFeatures={data.showAllFeaturesLink}
          />
        </div>
      ))}
      <Deploy />
      {articles.length > 0 ? (
        <ArticleList
          id="articles"
          title={
            <>
              Latest <em>articles</em>
            </>
          }
          link={{ label: 'All articles', href: '/articles' }}
          articles={articles}
        />
      ) : null}
      <Scope />
    </>
  )
}

export const renderHomeMarkdown = (
  sections: ServiceSection[],
  articles: Article[],
) => {
  const parts: string[] = []
  for (const section of sections) {
    if (section.name === 'home-hero') {
      const data = section.data as HomeHeroData
      parts.push(`# ${stripAccent(data.title)}\n\n${data.description}`)
    } else if (section.name === 'feature-row') {
      const data = section.data as FeatureRowData
      parts.push(
        `## ${data.tagline}: ${stripAccent(data.title)}\n\n${data.text}`,
      )
    }
  }
  if (articles.length > 0) {
    parts.push(
      `## Articles\n\n${articles
        .map((a) => `- [${a.title}](/articles/${a.slug}?md): ${a.excerpt}`)
        .join('\n')}`,
    )
  }
  return parts.join('\n\n')
}
