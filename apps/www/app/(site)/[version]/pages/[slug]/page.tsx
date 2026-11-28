import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import {
  getHeadcodeCollectionEntries,
  getHeadcodeCollectionEntry,
  getMeta,
} from '@/app/(site)/_lib/headcode'
import { siteVersion } from '@/app/(site)/_lib/version'
import { ArticleBodySections } from '@/app/(site)/_sections/article-sections'
import { PageHeader } from '@/components/page-header'
import { slugifyPath } from '@/headcode/utils'

type Props = { params: Promise<{ slug: string }> }

export const generateStaticParams = async () => {
  const entries = await getHeadcodeCollectionEntries(
    await siteVersion(),
    'pages',
  )
  return entries.length
    ? entries.map((entry) => ({
        slug: slugifyPath(entry.entry.name ?? entry.entry.slug),
      }))
    : [{ slug: '-' }]
}

export const generateMetadata = async ({
  params,
}: Props): Promise<Metadata> => {
  const { slug } = await params
  const bundle = await getHeadcodeCollectionEntry(
    await siteVersion(),
    'pages',
    slug,
  )
  if (!bundle) notFound()
  const meta = getMeta(bundle)
  return { title: meta?.title ?? slug, description: meta?.description }
}

export default function Page({ params }: Props) {
  return (
    <Suspense>
      <GeneralPage params={params} />
    </Suspense>
  )
}

async function GeneralPage({ params }: Props) {
  const [{ slug }, version] = await Promise.all([params, siteVersion()])
  const bundle = await getHeadcodeCollectionEntry(version, 'pages', slug)
  if (!bundle) notFound()
  const meta = getMeta(bundle)
  return (
    <>
      <PageHeader
        label="Page"
        title={meta?.title ?? slug}
        lead={meta?.description ?? ''}
      />
      <article className="theme-white section-y">
        <div className="container-page rich-text">
          <ArticleBodySections bundle={bundle} />
        </div>
      </article>
    </>
  )
}
