import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import {
  getHeadcodeArticles,
  getHeadcodeCollectionEntry,
} from '@/app/(site)/_lib/headcode'
import { siteVersion } from '@/app/(site)/_lib/version'
import { ArticleBodySections } from '@/app/(site)/_sections/article-sections'
import { ArticleLayout } from '@/components/article-layout'
import { bundleToArticle, canonicalArticleUrl } from '@/lib/articles'

type Props = { params: Promise<{ slug: string }> }

export const generateStaticParams = async () => {
  const articles = await getHeadcodeArticles(await siteVersion())
  return articles.length
    ? articles.map((article) => ({ slug: article.slug }))
    : [{ slug: '-' }]
}

export const generateMetadata = async ({
  params,
}: Props): Promise<Metadata> => {
  const { slug } = await params
  const bundle = await getHeadcodeCollectionEntry(
    await siteVersion(),
    'articles',
    slug,
  )
  const article = bundle ? bundleToArticle(bundle) : null
  if (!article) notFound()
  return {
    title: `${article.title} · Headcode CMS`,
    description: article.excerpt,
    alternates: { canonical: canonicalArticleUrl(article) },
  }
}

export default function Page({ params }: Props) {
  return (
    <Suspense>
      <ArticlePage params={params} />
    </Suspense>
  )
}

async function ArticlePage({ params }: Props) {
  const [{ slug }, version] = await Promise.all([params, siteVersion()])
  const [bundle, allArticles] = await Promise.all([
    getHeadcodeCollectionEntry(version, 'articles', slug),
    getHeadcodeArticles(version),
  ])
  const article = bundle ? bundleToArticle(bundle) : null
  if (!bundle || !article) notFound()
  return (
    <ArticleLayout article={article} allArticles={allArticles}>
      <ArticleBodySections bundle={bundle} />
    </ArticleLayout>
  )
}
