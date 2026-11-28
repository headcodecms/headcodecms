import {
  defaultArticleSections,
  defaultHomeSections,
  defaultLlmsTxt,
  defaultPageSections,
} from './defaults.ts'
import {
  articleMeta,
  code,
  ctaBand,
  featureRow,
  homeHero,
  image,
  llmsTxt,
  meta,
  snippet,
  text,
} from './sections.ts'

export const headcodeConfig = {
  collections: [
    {
      slug: 'articles',
      description:
        'Editorial articles for headcodecms.com — written and refined by Markus and writer agents over MCP.',
      sections: [articleMeta, text, snippet, code, image],
      defaults: defaultArticleSections,
    },
    {
      slug: 'pages',
      description: 'General pages such as imprint, privacy, or standalone guides.',
      sections: [meta, text, snippet, code, image],
      defaults: defaultPageSections,
    },
  ],
  globals: [
    {
      slug: 'home',
      path: '/',
      description: 'Homepage for headcodecms.com (hero copy, feature rows, and closing CTA).',
      sections: [meta, homeHero, featureRow, ctaBand],
      defaults: defaultHomeSections,
    },
    {
      slug: 'llms',
      path: '/llms.txt',
      description: 'Agent-readable Markdown served from /llms.txt.',
      sections: [llmsTxt],
      defaults: [defaultLlmsTxt],
    },
  ],
}
