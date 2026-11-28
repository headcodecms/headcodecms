import Image from 'next/image'

import { Markdown } from '@/app/(site)/_components/markdown'
import { getDataHeadcodeAttribute } from '@/app/(site)/_lib/headcode'
import { Code } from '@/components/docs/code'
import { Command } from '@/components/docs/command'
import type {
  ArticleMetaData,
  CodeData,
  ImageData,
  SnippetData,
  TextData,
} from '@/headcode/sections'
import type { ServiceEntryBundle, ServiceSection } from '@/headcode/types'
import { stripAccent } from '@/lib/articles'

const renderBodySection = (section: ServiceSection, headcode: string) => {
  switch (section.name) {
    case 'text': {
      const data = section.data as TextData
      return (
        <div
          key={section._id}
          className="rich-text !max-w-none"
          data-headcode={headcode}
        >
          <Markdown content={data.content} />
        </div>
      )
    }
    case 'snippet': {
      const data = section.data as SnippetData
      if (!data.tabs?.length) return null
      return (
        <div key={section._id} className="my-8 flex flex-col gap-3" data-headcode={headcode}>
          {data.title ? <h3 className="!mt-0">{data.title}</h3> : null}
          {data.description ? (
            <p className="text-base text-muted-foreground">{data.description}</p>
          ) : null}
          <Command
            tabs={data.tabs.map((tab) => ({
              label: tab.label || tab.value,
              code: tab.command,
            }))}
          />
        </div>
      )
    }
    case 'code': {
      const data = section.data as CodeData
      if (!data.code) return null
      return (
        <div key={section._id} className="my-8" data-headcode={headcode}>
          <Code
            filename={data.filename || 'Output'}
            language={(data.language || 'text') as never}
            code={data.code}
          />
        </div>
      )
    }
    case 'image': {
      const data = section.data as ImageData
      if (!data.image?.src) return null
      return (
        <figure key={section._id} data-headcode={headcode}>
          <Image
            src={data.image.src}
            alt={data.alt || data.image.alt || ''}
            width={data.image.width || 1200}
            height={data.image.height || 675}
            placeholder={data.image.blurDataURL ? 'blur' : 'empty'}
            blurDataURL={data.image.blurDataURL || undefined}
          />
          {data.caption ? <figcaption>{data.caption}</figcaption> : null}
        </figure>
      )
    }
    default:
      return null
  }
}

export const ArticleBodySections = ({
  bundle,
}: {
  bundle: ServiceEntryBundle
}) => (
  <>
    {bundle.sections.map((section) =>
      renderBodySection(section, getDataHeadcodeAttribute(bundle.entry, section)),
    )}
  </>
)

export const renderSectionsMarkdown = (sections: ServiceSection[]) =>
  sections
    .map((section) => {
      switch (section.name) {
        case 'article-meta': {
          const data = section.data as ArticleMetaData
          return [
            `# ${stripAccent(data.title)}`,
            data.excerpt,
          ]
            .filter(Boolean)
            .join('\n\n')
        }
        case 'meta': {
          const data = section.data as { title?: string; description?: string }
          return data.title ? `# ${data.title}\n\n${data.description ?? ''}`.trim() : ''
        }
        case 'text':
          return (section.data as TextData).content.trim()
        case 'snippet': {
          const data = section.data as SnippetData
          const tabs = (data.tabs ?? [])
            .map((tab) => `### ${tab.label || tab.value}\n\n\`\`\`bash\n${tab.command}\n\`\`\``)
            .join('\n\n')
          return [data.title ? `## ${data.title}` : '', data.description, tabs]
            .filter(Boolean)
            .join('\n\n')
        }
        case 'code': {
          const data = section.data as CodeData
          return `${data.filename ? `### ${data.filename}\n\n` : ''}\`\`\`${data.language || 'text'}\n${data.code}\n\`\`\``
        }
        case 'image': {
          const data = section.data as ImageData
          if (!data.image?.src) return ''
          return `![${data.alt || data.image.alt || ''}](${data.image.src})${data.caption ? `\n\n_${data.caption}_` : ''}`
        }
        default:
          return ''
      }
    })
    .filter(Boolean)
    .join('\n\n')
