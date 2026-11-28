import Link from 'next/link'
import { SiGithub } from 'react-icons/si'

import { getDataHeadcodeAttribute } from '@/app/(site)/_lib/headcode'
import { ArticleList } from '@/components/home/article-list'
import { Deploy } from '@/components/home/deploy'
import {
  AgentsVisual,
  OpsVisual,
  PublishVisual,
  RustVisual,
  SearchVisual,
  TryVisual,
} from '@/components/home/feature-visuals'
import { HeroDemo } from '@/components/home/hero-demo'
import { How } from '@/components/home/how'
import { Principles } from '@/components/home/principles'
import { Problem } from '@/components/home/problem'
import { Scope } from '@/components/home/scope'
import { Story } from '@/components/home/story'
import { WhichCms } from '@/components/home/which-cms'
import { ImageText } from '@/components/image-text'
import { buttonVariants } from '@/components/ui/button'
import {
  defaultCtaBand,
  defaultFeatureRows,
  defaultHomeHero,
} from '@/headcode/defaults'
import type {
  CtaBandData,
  FeatureRowData,
  HomeHeroData,
} from '@/headcode/sections'
import type { ServiceEntryBundle, ServiceSection } from '@/headcode/types'
import { byTag, renderAccent, stripAccent, type Article } from '@/lib/articles'
import { repoUrl } from '@/lib/docs'
import { cn } from '@/lib/utils'

const visuals: Record<string, React.ReactNode> = {
  try: <TryVisual />,
  agents: <AgentsVisual />,
  search: <SearchVisual />,
  publish: <PublishVisual />,
  rust: <RustVisual />,
  ops: <OpsVisual />,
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
          <p className="type-lead text-muted-foreground md:col-span-6">
            {data.description}
          </p>
          <div className="flex flex-wrap gap-3 md:col-span-6 md:justify-end">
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
              <Link
                href={data.secondaryButton.url}
                className={cn(
                  buttonVariants({ variant: 'outline' }),
                  'h-12 rounded-none px-6 text-base',
                )}
              >
                {data.secondaryButton.title}
              </Link>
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

const CmsCta = ({
  data,
  headcode,
}: {
  data: CtaBandData
  headcode?: string
}) => (
  <section id="start" className="theme-blue section-y" data-headcode={headcode}>
    <div className="container-page flex flex-col gap-12">
      <h2 className="type-display max-w-[16ch]">{renderAccent(data.title)}</h2>
      <div className="grid gap-8 md:grid-cols-12 md:items-center">
        <p className="type-lead text-muted-foreground md:col-span-6">
          {data.description}
        </p>
        <div className="flex flex-wrap gap-3 md:col-span-6 md:justify-end">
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
            <Link
              href={data.secondaryButton.url}
              className={cn(
                buttonVariants({ variant: 'outline' }),
                'h-12 rounded-none px-6 text-base',
              )}
            >
              {data.secondaryButton.title}
            </Link>
          ) : null}
        </div>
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

  const ctaSection = bundle?.sections.find((s) => s.name === 'cta-band')
  const ctaData =
    (ctaSection?.data as CtaBandData | undefined) ??
    (defaultCtaBand.data as CtaBandData)

  const mainArticles = articles.filter((a) => a.tag !== 'comparisons')
  const comparisonArticles = byTag(articles, 'comparisons')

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
      <Problem />
      <Story />
      <How />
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
            text={data.text}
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
      {mainArticles.length > 0 ? (
        <ArticleList
          id="articles"
          title={
            <>
              Websites <em>and</em> agents
            </>
          }
          link={{ label: 'All articles', href: '/articles' }}
          articles={mainArticles}
        />
      ) : null}
      <Scope />
      <Principles />
      {comparisonArticles.length > 0 ? (
        <ArticleList
          id="compare"
          title={
            <>
              How Headcode <em>compares</em>
            </>
          }
          link={{ label: 'All comparisons', href: '/articles/tag/comparisons' }}
          articles={comparisonArticles}
        />
      ) : null}
      <CmsCta
        data={ctaData}
        headcode={
          bundle && ctaSection
            ? getDataHeadcodeAttribute(bundle.entry, ctaSection)
            : undefined
        }
      />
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
    } else if (section.name === 'cta-band') {
      const data = section.data as CtaBandData
      parts.push(`## ${stripAccent(data.title)}\n\n${data.description}`)
    }
  }
  if (articles.length > 0) {
    parts.push(
      `## Articles\n\n${articles
        .map((a) => `- [${a.title}](/articles/${a.slug}?md) — ${a.excerpt}`)
        .join('\n')}`,
    )
  }
  return parts.join('\n\n')
}
