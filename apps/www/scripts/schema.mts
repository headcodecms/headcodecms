// Writes, from headcode/config.ts and headcode/defaults.ts:
// - headcode.schema.json: the JSON Schema for the Rust backend
// - headcode.seed.json: initial globals and launch articles for `headcode seed`
import { writeFileSync } from 'node:fs'
import { z } from 'zod'

import { headcodeConfig } from '../headcode/config.ts'
import { seedEntries } from '../headcode/defaults.ts'
import type { HeadcodeSectionConfig } from '../headcode/types.ts'

type EntryConfig = {
  slug: string
  path?: string
  description: string
  sections: readonly HeadcodeSectionConfig[]
  defaults: readonly { name: string; data: unknown }[]
}

const globals: readonly EntryConfig[] = headcodeConfig.globals
const collections: readonly EntryConfig[] = headcodeConfig.collections

const sections: Record<string, unknown> = {}
for (const config of [...globals, ...collections])
  for (const section of config.sections)
    sections[section.name] ??= z.toJSONSchema(
      z.object(section.fields).meta({
        title: section.label,
        description: section.description,
      }),
      {
        io: 'input',
        // JSON object keys may be reordered by the backend, also inside lists.
        override({ jsonSchema }) {
          if (jsonSchema.properties)
            jsonSchema.fieldOrder = Object.keys(jsonSchema.properties)
        },
      },
    )

const entryType = ({
  slug,
  path,
  description,
  sections,
  defaults,
}: EntryConfig) => ({
  slug,
  ...(path ? { path } : {}),
  description,
  sections: sections.map((section) => section.name),
  defaults,
})

const write = (file: string, value: unknown) => {
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
  console.log(`wrote ${file}`)
}

write('headcode.schema.json', {
  sections,
  globals: globals.map(entryType),
  collections: collections.map(entryType),
})

write('headcode.seed.json', seedEntries)
