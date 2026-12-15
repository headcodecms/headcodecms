type Field = {
  field?: string
  defaultNow?: boolean
  title?: string
  description?: string
  options?: { label: string; value: string }[]
  default?: unknown
  items?: ObjectSchema
}

type ObjectSchema = {
  title?: string
  description?: string
  fieldOrder?: string[]
  properties?: Record<string, Field>
}

type EntryType = {
  slug: string
  path?: string
  sections: string[]
  defaults?: { name: string; data: Record<string, unknown> }[]
}

export type Schema = {
  sections: Record<string, ObjectSchema>
  globals: EntryType[]
  collections: EntryType[]
}

export type FieldConfig = {
  type?: string
  label: string
  description?: string
  options?: Field['options']
  itemFields?: Fields
  default?: unknown
}

export type Fields = Record<string, FieldConfig>

function fields({ properties = {}, fieldOrder = [] }: ObjectSchema): Fields {
  const names = new Set([...fieldOrder, ...Object.keys(properties)])
  return Object.fromEntries(
    [...names]
      .filter((name) => Object.hasOwn(properties, name))
      .map((name) => {
        const field = properties[name]
        return [
          name,
          {
            type: field.field,
            label: field.title ?? name,
            description: field.description,
            options: field.options,
            default: field.default,
            itemFields:
              field.field === 'list' && field.items
                ? fields(field.items)
                : undefined,
          },
        ]
      }),
  )
}

export const defaultData = (fields: Fields) =>
  Object.fromEntries(
    Object.entries(fields).map(([name, field]) => [
      name,
      structuredClone(field.default),
    ]),
  )

// Resolve the site's section names once, including nested list controls.
export function editorConfig(schema: Schema) {
  function entry({ sections, defaults = [], ...entry }: EntryType) {
    return {
      ...entry,
      // Resolve time-dependent defaults when creating an entry, never at site build time.
      defaults() {
        return defaults.map(({ name, data }) => {
          const values = structuredClone(data)
          for (const [key, field] of Object.entries(
            schema.sections[name].properties ?? {},
          )) {
            if (field.field === 'datetime' && field.defaultNow)
              values[key] = Date.now()
          }
          return { name, data: values }
        })
      },
      sections: sections.map((name) => {
        const section = schema.sections[name]
        return {
          name,
          label: section.title ?? name,
          description: section.description,
          fields: fields(section),
        }
      }),
    }
  }
  return {
    globals: schema.globals.map(entry),
    collections: schema.collections.map(entry),
  }
}

export type Config = ReturnType<typeof editorConfig>
export type SectionConfig = Config['globals'][number]['sections'][number]

export const parseSlug = (slug: string) => {
  const slash = slug.indexOf('/')
  return slash < 0
    ? { type: slug, name: null }
    : { type: slug.slice(0, slash), name: slug.slice(slash + 1) }
}

export const entryConfig = (config: Config, slug: string) => {
  const { type, name } = parseSlug(slug)
  return (name === null ? config.globals : config.collections).find(
    (entry) => entry.slug === type,
  )
}

export const displayPath = (slug: string) => '/' + slug.replace(/\/index$/, '')
export const sitePath = (config: Config, slug: string) =>
  slug.includes('/')
    ? displayPath(slug)
    : (entryConfig(config, slug)?.path ?? '/')

export const editorHref = (slug: string) => `/admin/entries/${slug}`
