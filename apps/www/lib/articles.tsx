import * as React from 'react'

import type { ArticleMetaData } from '@/headcode/sections'
import type { ServiceEntryBundle } from '@/headcode/types'

export type Author = {
  slug: string
  name: string
  initials: string
  role: string
  bio: string
  profile: { network: string; url: string }
  links: { label: string; url: string }[]
}

export type Tag = {
  slug: string
  name: string
  /** Singular, for the meta line of a card. */
  label: string
  description: string
  /** Cover colors: a theme-* class. */
  theme: string
}

export type Article = {
  slug: string
  title: string
  /** Title with an accent word in <em>, for the article header. */
  headline?: React.ReactNode
  excerpt: string
  summary?: string
  /** Typographic cover text. */
  cover: React.ReactNode
  tag: Tag['slug']
  author: Author['slug']
  publishedAt: string
  readingTime: number
  featured?: boolean
}

export const authors: Author[] = [
  {
    slug: 'markus-tripp',
    name: 'Markus Tripp',
    initials: 'MT',
    role: 'Creator of Headcode CMS & mstack',
    bio: '25 years building enterprise software, e-commerce and web platforms — from Java EE at Sony and Fabasoft to Shopify Plus for SodaStream and Censhare DAM for XXXLutz. Now building Rust MCP infrastructure and Headcode CMS.',
    profile: { network: 'LinkedIn', url: 'https://www.linkedin.com/in/markustripp/' },
    links: [
      { label: 'Medium', url: 'https://medium.com/@markustripp' },
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/markustripp/' },
      { label: 'mext.at', url: 'https://mext.at' },
      { label: 'GitHub', url: 'https://github.com/markustripp' },
    ],
  },
]

export const tags: Tag[] = [
  {
    slug: 'headcode',
    name: 'Headcode CMS',
    label: 'Headcode',
    description:
      'How Headcode CMS works: installation, schemas in TypeScript, MCP editing, draft and publish, and the live read-only demo.',
    theme: 'theme-gray',
  },
  {
    slug: 'mstack',
    name: 'mstack & Rust',
    label: 'mstack',
    description:
      'Single-tenant Rust MCP backends, embedded Turso, copy-own-adapt modules, and Uncloud operations.',
    theme: 'theme-blue',
  },
  {
    slug: 'infrastructure',
    name: 'AI Infrastructure',
    label: 'Infrastructure',
    description:
      'Agentic software architecture, MCP and CLI surfaces, short-lived tokens, zero-PII auth, and self-hosted operations.',
    theme: 'theme-black',
  },
  {
    slug: 'perspectives',
    name: 'AI & Work',
    label: 'AI & Work',
    description:
      'Goal-oriented workflows, flat organizations, the future of websites, and pragmatic software craft.',
    theme: 'theme-sky',
  },
  {
    slug: 'comparisons',
    name: 'Comparisons',
    label: 'Comparison',
    description:
      'Honest side-by-side articles. Where Headcode fits, and where another tool is the better choice.',
    theme: 'theme-white',
  },
]

/** Turns lightweight `*accent*` markers in CMS strings into `<em>accent</em>` spans. */
export const renderAccent = (text: string): React.ReactNode => {
  const parts = text.split(/(\*[^*]+\*)/g)
  return parts.map((part, index) =>
    part.startsWith('*') && part.endsWith('*') && part.length > 2 ? (
      <em key={index}>{part.slice(1, -1)}</em>
    ) : (
      <React.Fragment key={index}>{part}</React.Fragment>
    ),
  )
}

export const stripAccent = (text: string) => text.replace(/\*([^*]+)\*/g, '$1')

export const bundleToArticle = (bundle: ServiceEntryBundle): Article | null => {
  const metaSection = bundle.sections.find((s) => s.name === 'article-meta')
  if (!metaSection) return null
  const data = metaSection.data as ArticleMetaData
  const slug = bundle.entry.name ?? bundle.entry.slug
  const isoDate = new Date(data.publishedAt || bundle.entry.modificationTime)
    .toISOString()
    .slice(0, 10)
  return {
    slug,
    title: data.title,
    headline: data.headline ? renderAccent(data.headline) : undefined,
    excerpt: data.excerpt || data.description,
    summary: data.summary || undefined,
    cover: renderAccent(data.cover || data.title),
    tag: data.tag || 'headcode',
    author: data.author || 'markus-tripp',
    publishedAt: isoDate,
    readingTime: Number(data.readingTime) || 5,
    featured: Boolean(data.featured),
  }
}

export const articleHref = (a: Article) => `/articles/${a.slug}`
export const canonicalArticleUrl = (a: Article) => `https://headcodecms.com/articles/${a.slug}`
export const tagHref = (t: Tag) => `/articles/tag/${t.slug}`

export const getTag = (slug: string) => tags.find((t) => t.slug === slug)
export const getAuthor = (slug: string) =>
  authors.find((a) => a.slug === slug) ?? authors[0]

export const byDate = (list: Article[]) =>
  [...list].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))

export const byTag = (list: Article[], slug: string) =>
  byDate(list.filter((a) => a.tag === slug))

/** Same tag first, then the newest of the rest. */
export const related = (list: Article[], article: Article, count = 3) =>
  [...byTag(list, article.tag), ...byDate(list)]
    .filter((a, i, arr) => a.slug !== article.slug && arr.indexOf(a) === i)
    .slice(0, count)

export const formatDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
