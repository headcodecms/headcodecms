import Link from 'next/link'
import * as React from 'react'

type ListBlock = { type: 'list'; ordered: boolean; items: string[] }
type Block =
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'code'; language: string; code: string }
  | { type: 'hr' }
  | ListBlock

const parseMarkdown = (content: string): Block[] => {
  const blocks: Block[] = []
  let paragraph: string[] = []
  let list: ListBlock | null = null
  let inFence = false
  let fenceLang = ''
  let fenceLines: string[] = []

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      blocks.push({ type: 'paragraph', text: paragraph.join(' ') })
      paragraph = []
    }
  }
  const flushList = () => {
    if (list) {
      blocks.push(list)
      list = null
    }
  }

  for (const raw of content.replace(/\r\n/g, '\n').split('\n')) {
    const trimmed = raw.trim()

    if (trimmed.startsWith('```')) {
      if (!inFence) {
        flushParagraph()
        flushList()
        inFence = true
        fenceLang = trimmed.slice(3).trim()
        fenceLines = []
      } else {
        blocks.push({
          type: 'code',
          language: fenceLang || 'text',
          code: fenceLines.join('\n'),
        })
        inFence = false
        fenceLang = ''
        fenceLines = []
      }
      continue
    }

    if (inFence) {
      fenceLines.push(raw)
      continue
    }

    if (!trimmed) {
      flushParagraph()
      flushList()
      continue
    }

    if (trimmed === '---' || trimmed === '***') {
      flushParagraph()
      flushList()
      blocks.push({ type: 'hr' })
      continue
    }

    const heading = trimmed.match(/^(#{2,3})\s+(.+)$/)
    if (heading) {
      flushParagraph()
      flushList()
      blocks.push({
        type: 'heading',
        level: heading[1].length as 2 | 3,
        text: heading[2],
      })
      continue
    }

    if (trimmed.startsWith('> ')) {
      flushParagraph()
      flushList()
      blocks.push({ type: 'quote', text: trimmed.slice(2) })
      continue
    }

    const item = trimmed.match(/^(-|\*|\d+\.)\s+(.+)$/)
    if (item) {
      flushParagraph()
      const ordered = /\d+\./.test(item[1])
      if (!list || list.ordered !== ordered) {
        flushList()
        list = { type: 'list', ordered, items: [] }
      }
      list.items.push(item[2])
      continue
    }

    flushList()
    paragraph.push(trimmed)
  }

  if (inFence && fenceLines.length > 0) {
    blocks.push({
      type: 'code',
      language: fenceLang || 'text',
      code: fenceLines.join('\n'),
    })
  }
  flushParagraph()
  flushList()
  return blocks
}

const renderInline = (text: string): React.ReactNode =>
  text
    .split(/(\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g)
    .map((part, index) => {
      const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (link) {
        const [, label, href] = link
        if (href.startsWith('http://') || href.startsWith('https://')) {
          return (
            <a key={index} href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          )
        }
        return (
          <Link key={index} href={href}>
            {label}
          </Link>
        )
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return <code key={index}>{part.slice(1, -1)}</code>
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={index}>{renderInline(part.slice(2, -2))}</strong>
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return <em key={index}>{part.slice(1, -1)}</em>
      }
      return <React.Fragment key={index}>{part}</React.Fragment>
    })

export const Markdown = ({ content }: { content: string }) => (
  <>
    {parseMarkdown(content).map((block, index) => {
      switch (block.type) {
        case 'heading':
          return block.level === 2 ? (
            <h2 key={index}>{renderInline(block.text)}</h2>
          ) : (
            <h3 key={index}>{renderInline(block.text)}</h3>
          )
        case 'list': {
          const Tag = block.ordered ? 'ol' : 'ul'
          return (
            <Tag key={index}>
              {block.items.map((item, i) => (
                <li key={i}>{renderInline(item)}</li>
              ))}
            </Tag>
          )
        }
        case 'quote':
          return <blockquote key={index}>{renderInline(block.text)}</blockquote>
        case 'code':
          return (
            <pre
              key={index}
              className="overflow-x-auto rounded-md border bg-muted p-4 font-mono text-sm leading-relaxed"
            >
              <code>{block.code}</code>
            </pre>
          )
        case 'hr':
          return <hr key={index} />
        default:
          return <p key={index}>{renderInline(block.text)}</p>
      }
    })}
  </>
)
