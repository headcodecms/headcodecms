import type { Metadata } from 'next'
import { Suspense } from 'react'

import { getHeadcodeArticles } from '@/app/(site)/_lib/headcode'
import { siteVersion } from '@/app/(site)/_lib/version'
import { ArticleIndex } from '@/components/article-index'
import { PageHeader } from '@/components/page-header'

export const metadata: Metadata = {
  title: 'Articles · Headcode CMS',
  description:
    'Field notes on Headcode CMS, single-tenant Rust MCP backends (mstack), agent infrastructure, and modern websites.',
}

export default function Page() {
  return (
    <Suspense>
      <ArticlesPage />
    </Suspense>
  )
}

async function ArticlesPage() {
  const articles = await getHeadcodeArticles(await siteVersion())
  return (
    <>
      <PageHeader
        label="Articles"
        title={
          <>
            Notes on <em>agentic</em> websites and MCP
          </>
        }
        lead="How Headcode CMS and mstack work underneath, how teams work with agents, and how to try the live demo."
      />
      <ArticleIndex list={articles} allArticles={articles} />
    </>
  )
}
