import type { MetadataRoute } from 'next'

import { getHeadcodeSitemapEntries } from '@/app/(site)/_lib/headcode'
import { siteUrl } from '@/app/(site)/_lib/seo'
import { headcodeConfig } from '@/headcode/config'
import type { ServiceEntry } from '@/headcode/types'
import { entryPath } from '@/headcode/utils'
import { docsPages } from '@/lib/docs'

const pagePaths: Record<string, string> = Object.fromEntries(
  headcodeConfig.globals.flatMap((global) =>
    'path' in global && global.path && !global.path.includes('.')
      ? [[global.slug, global.path]]
      : [],
  ),
)

const url = (path: string, { modificationTime }: ServiceEntry) => ({
  url: `${siteUrl}${path === '/' ? '' : path}`,
  lastModified: new Date(modificationTime),
  changeFrequency: path === '/' ? ('weekly' as const) : ('monthly' as const),
  priority: path === '/' ? 1 : 0.8,
})

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { globals, collections } = await getHeadcodeSitemapEntries('live')
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/articles`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${siteUrl}/features`, changeFrequency: 'monthly', priority: 0.8 },
    ...docsPages.map((p) => ({
      url: `${siteUrl}${p.href}`,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ]
  return [
    ...globals.flatMap((entry) =>
      pagePaths[entry.slug] ? [url(pagePaths[entry.slug], entry)] : [],
    ),
    ...collections.map((entry) => url(entryPath(entry), entry)),
    ...staticPages,
  ]
}
