import { cacheLife, cacheTag, revalidateTag } from 'next/cache'
import { connection } from 'next/server'

import { headcodeConfig } from '@/headcode/config'
import type { ArticleMetaData } from '@/headcode/sections'
import type {
  DataHeadcode,
  Fields,
  HeadcodeVersion,
  ServiceEntry,
  ServiceEntryBundle,
  ServiceSection,
} from '@/headcode/types'
import { bundleToArticle, byDate, type Article } from '@/lib/articles'

export type EntryBundle = ServiceEntryBundle

const entryConfigs = [...headcodeConfig.globals, ...headcodeConfig.collections]

const backendUrl = (
  process.env.HEADCODE_URL ?? 'http://localhost:3080'
).replace(/\/$/, '')

export const headcodeTag = 'headcode'

export const expireSite = () => revalidateTag(headcodeTag, { expire: 0 })

type BackendEntry = {
  slug: string
  sections: { id?: string; name: string; data: unknown }[]
  updated_at: string
}

const fetchLive = async (path: string) => {
  'use cache'
  cacheLife('max')
  cacheTag(headcodeTag)
  const res = await fetch(`${backendUrl}/live${path}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Headcode backend: ${res.status} for ${path}`)
  return res.json()
}

const sectionFields = new Map<string, Fields>(
  entryConfigs.flatMap((config) =>
    config.sections.map((section) => [section.name, section.fields as Fields]),
  ),
)

const parseData = (name: string, data: unknown) => {
  const fields = sectionFields.get(name)
  if (!fields) return data
  const values = (data && typeof data === 'object' ? data : {}) as Record<
    string,
    unknown
  >
  return Object.fromEntries(
    Object.entries(fields).map(([key, field]) => {
      const parsed = field.safeParse(values[key])
      if (parsed.success) return [key, parsed.data]
      console.warn(`[headcode] Invalid field "${name}.${key}". Using default.`)
      return [key, field.parse(undefined)]
    }),
  )
}

const toBundle = ({
  slug,
  sections,
  updated_at,
}: BackendEntry): EntryBundle => {
  const [type, name] = slug.includes('/') ? slug.split('/', 2) : [slug, null]
  return {
    entry: {
      _id: slug,
      slug: type,
      name,
      modificationTime: Date.parse(updated_at),
    },
    sections: sections.map((section, pos) => ({
      _id: section.id ?? `${slug}#${pos}`,
      name: section.name,
      pos,
      data: parseData(section.name, section.data),
    })),
  }
}

const fetchDraft = async (token: string, path: string) => {
  await connection()
  const res = await fetch(`${backendUrl}/draft${path}`, {
    headers: { 'x-headcode-preview': token },
    cache: 'no-store',
  })
  if (res.status === 404 || res.status === 401) return null
  if (!res.ok) throw new Error(`Headcode backend: ${res.status} for ${path}`)
  return res.json()
}

const read = (version: HeadcodeVersion, path: string) =>
  version === 'live'
    ? fetchLive(path)
    : fetchDraft(version.slice('preview-'.length), path)

const getEntry = async (version: HeadcodeVersion, slug: string) => {
  const entry = (await read(version, `/${slug}`)) as BackendEntry | null
  return entry && toBundle(entry)
}

const getEntries = async (version: HeadcodeVersion, prefix = '') => {
  const list = (await read(
    version,
    `?prefix=${encodeURIComponent(prefix)}`,
  )) as {
    entries: BackendEntry[]
  } | null
  return (list?.entries ?? []).map(toBundle)
}

export const getHeadcodeGlobal = (version: HeadcodeVersion, slug: string) =>
  getEntry(version, slug)

export const getHeadcodeCollectionEntry = (
  version: HeadcodeVersion,
  slug: string,
  name: string,
) => getEntry(version, `${slug}/${name}`)

export const getHeadcodeCollectionEntries = (
  version: HeadcodeVersion,
  slug: string,
) => getEntries(version, `${slug}/`)

export const getHeadcodeArticles = async (
  version: HeadcodeVersion,
): Promise<Article[]> => {
  const bundles = await getHeadcodeCollectionEntries(version, 'articles')
  const articles = bundles
    .map(bundleToArticle)
    .filter((a): a is Article => a !== null)
  return byDate(articles)
}

export const getHeadcodeSitemapEntries = async (version: HeadcodeVersion) => {
  const entries = (await getEntries(version)).map((bundle) => bundle.entry)
  return {
    globals: entries.filter((entry) => entry.name === null),
    collections: entries.filter((entry) => entry.name !== null),
  }
}

export const getSection = <TData = unknown>(
  sections: ServiceSection[],
  name: string,
) =>
  sections.find((section) => section.name === name) as
    | (ServiceSection & { data: TData })
    | undefined

export const getMeta = (bundle: EntryBundle) => {
  const articleMeta = getSection<ArticleMetaData>(
    bundle.sections,
    'article-meta',
  )?.data
  if (articleMeta) {
    return {
      title: articleMeta.title,
      description: articleMeta.description || articleMeta.excerpt,
    }
  }
  return (
    getSection<{ title: string; description: string }>(bundle.sections, 'meta')
      ?.data ?? null
  )
}

export const getDataHeadcodeAttribute = (
  entry: ServiceEntry,
  section: ServiceSection,
) => {
  const entryConfig = entryConfigs.find((item) => item.slug === entry.slug)
  const sectionConfig = [entryConfig, ...entryConfigs]
    .flatMap((item): { name: string; description?: string }[] =>
      item ? [...item.sections] : [],
    )
    .find((item) => item.name === section.name)
  return JSON.stringify({
    entry: {
      id: entry._id,
      slug: entry.slug,
      name: entry.name,
      modificationTime: entry.modificationTime,
      description: entryConfig?.description,
    },
    section: {
      id: section._id,
      name: section.name,
      pos: Number(section.pos),
      description: sectionConfig?.description,
    },
  } satisfies DataHeadcode)
}
