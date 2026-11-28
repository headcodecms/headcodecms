import {
  getHeadcodeArticles,
  getHeadcodeCollectionEntry,
  getHeadcodeGlobal,
} from '@/app/(site)/_lib/headcode'
import { renderSectionsMarkdown } from '@/app/(site)/_sections/article-sections'
import { renderHomeMarkdown } from '@/app/(site)/_sections/home-sections'
import type { HeadcodeVersion } from '@/headcode/types'

const renderPath = async (
  version: HeadcodeVersion,
  segment?: string,
  slug?: string,
) => {
  switch (segment?.replace(/^\//, '')) {
    case undefined: {
      const [home, articles] = await Promise.all([
        getHeadcodeGlobal(version, 'home'),
        getHeadcodeArticles(version),
      ])
      return home ? renderHomeMarkdown(home.sections, articles) : null
    }
    case 'articles': {
      if (slug) {
        const entry = await getHeadcodeCollectionEntry(
          version,
          'articles',
          slug,
        )
        return entry ? renderSectionsMarkdown(entry.sections) : null
      }
      const articles = await getHeadcodeArticles(version)
      return [
        '# Articles · Headcode CMS',
        ...articles.map(
          (a) =>
            `## [${a.title}](/articles/${a.slug}?md)\n\n${a.publishedAt} · ${a.readingTime} min read\n\n${a.excerpt}`,
        ),
      ].join('\n\n')
    }
    case 'pages': {
      if (!slug) return null
      const entry = await getHeadcodeCollectionEntry(version, 'pages', slug)
      return entry ? renderSectionsMarkdown(entry.sections) : null
    }
    default:
      return null
  }
}

export async function GET(
  _request: Request,
  { params }: RouteContext<'/[version]/headcode-markdown.txt/[[...path]]'>,
) {
  const { version, path: [segment, slug] = [] } = await params
  const content = await renderPath(version as HeadcodeVersion, segment, slug)
  return new Response(content ? `${content}\n` : 'Not found\n', {
    status: content ? 200 : 404,
    headers: {
      vary: 'Accept',
      'content-type': `text/${content ? 'markdown' : 'plain'}; charset=utf-8`,
    },
  })
}
