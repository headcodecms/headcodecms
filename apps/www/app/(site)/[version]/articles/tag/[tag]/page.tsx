import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { getHeadcodeArticles } from '@/app/(site)/_lib/headcode'
import { siteVersion } from '@/app/(site)/_lib/version'
import { ArticleIndex } from '@/components/article-index'
import { PageHeader } from '@/components/page-header'
import { byTag, getTag, tags } from '@/lib/articles'

type Props = { params: Promise<{ tag: string }> }

export const generateStaticParams = () =>
  tags.map((tag) => ({ tag: tag.slug }))

export const generateMetadata = async ({
  params,
}: Props): Promise<Metadata> => {
  const { tag: slug } = await params
  const tag = getTag(slug)
  if (!tag) notFound()
  return {
    title: `${tag.name} · Articles · Headcode CMS`,
    description: tag.description,
  }
}

export default function Page({ params }: Props) {
  return (
    <Suspense>
      <TagPage params={params} />
    </Suspense>
  )
}

async function TagPage({ params }: Props) {
  const [{ tag: slug }, version] = await Promise.all([params, siteVersion()])
  const tag = getTag(slug)
  if (!tag) notFound()
  const allArticles = await getHeadcodeArticles(version)
  const list = byTag(allArticles, tag.slug)
  return (
    <>
      <PageHeader label="Topic" title={tag.name} lead={tag.description} />
      <ArticleIndex list={list} allArticles={allArticles} active={tag.slug} />
    </>
  )
}
