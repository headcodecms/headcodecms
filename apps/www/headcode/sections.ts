import {
  CheckboxField,
  DateTimeField,
  ImageField,
  LinkField,
  ListField,
  RichtextField,
  SelectField,
  TextareaField,
  TextField,
} from './fields.ts'
import type { InferFields } from './types.ts'

export const meta = {
  name: 'meta',
  label: 'Page Meta',
  description:
    'SEO title and description of the page. Keep it first on every page.',
  fields: {
    title: TextField({
      label: 'Title',
      description: 'HTML title and search title (50-60 characters).',
    }),
    description: TextareaField({
      label: 'Description',
      description: 'Meta description (140-160 characters).',
    }),
  },
}

export const homeHero = {
  name: 'home-hero',
  label: 'Homepage Hero',
  description:
    'Main hero at the top of the homepage. Wrap one accent word in *asterisks* for Instrument Serif italics.',
  fields: {
    facts: ListField({
      label: 'Badge Facts',
      description: 'Short pill labels above the headline.',
      fields: { label: TextField({ label: 'Label' }) },
    }),
    title: TextField({
      label: 'Headline',
      description: 'Main display headline. Use *word* for serif italics.',
    }),
    description: TextareaField({
      label: 'Lead',
      description: 'Short supporting paragraph beside the hero actions.',
    }),
    primaryButton: LinkField({ label: 'Primary Button' }),
    secondaryButton: LinkField({ label: 'Secondary Button' }),
  },
}

export const featureRow = {
  name: 'feature-row',
  label: 'Feature Row',
  description:
    'Split feature section with bespoke visual, tagline, headline (supports *italics*), copy, and optional CTA.',
  fields: {
    anchor: TextField({
      label: 'Anchor ID',
      description: 'HTML id attribute such as "try", "agents", "rust".',
    }),
    theme: SelectField({
      label: 'Surface Theme',
      options: [
        { label: 'Black', value: 'theme-black' },
        { label: 'Gray', value: 'theme-gray' },
        { label: 'White', value: 'theme-white' },
        { label: 'Blue', value: 'theme-blue' },
      ],
      defaultValue: 'theme-white',
    }),
    imageSide: SelectField({
      label: 'Visual Side',
      options: [
        { label: 'Right', value: 'right' },
        { label: 'Left', value: 'left' },
      ],
      defaultValue: 'right',
    }),
    visual: SelectField({
      label: 'Visual',
      options: [
        { label: 'Try read-only', value: 'try' },
        { label: 'Agents', value: 'agents' },
        { label: 'SEO & GEO', value: 'search' },
        { label: 'Publishing', value: 'publish' },
        { label: 'Rust core', value: 'rust' },
        { label: 'Agent operations', value: 'ops' },
        { label: 'EU & GDPR', value: 'eu' },
      ],
      defaultValue: 'try',
    }),
    tagline: TextField({ label: 'Tagline' }),
    title: TextField({
      label: 'Title',
      description: 'Use *word* for Instrument Serif italics.',
    }),
    text: TextareaField({ label: 'Copy' }),
    cta: LinkField({ label: 'Action Link' }),
    showAllFeaturesLink: CheckboxField({
      label: 'Show "All features" link',
    }),
  },
}

export const ctaBand = {
  name: 'cta-band',
  label: 'Call to Action',
  description: 'Closing CTA band on the homepage.',
  fields: {
    title: TextField({
      label: 'Title',
      description: 'Use *word* for Instrument Serif italics.',
    }),
    description: TextareaField({ label: 'Description' }),
    primaryButton: LinkField({ label: 'Primary Button' }),
    secondaryButton: LinkField({ label: 'Secondary Button' }),
  },
}

export const articleMeta = {
  name: 'article-meta',
  label: 'Article Meta',
  description:
    'Metadata for an article: title, italic headline, excerpt, typographic cover, tag, author, date, reading time, and featured flag. Keep first.',
  fields: {
    ...meta.fields,
    headline: TextField({
      label: 'Display Headline',
      description:
        'Optional headline with *word* in asterisks for Instrument Serif italic accent.',
    }),
    excerpt: TextareaField({
      label: 'Excerpt',
      description: 'Shown on article cards and at the top of the article.',
    }),
    summary: TextareaField({
      label: 'Executive Summary',
      description: 'Short summary for syndication and agent previews.',
    }),
    cover: TextField({
      label: 'Cover Text',
      description:
        'Two or three words for the typographic cover card. Use *word* for italics.',
    }),
    tag: SelectField({
      label: 'Topic Tag',
      options: [
        { label: 'Headcode CMS', value: 'headcode' },
        { label: 'mstack & Rust', value: 'mstack' },
        { label: 'AI Infrastructure', value: 'infrastructure' },
        { label: 'AI & Work', value: 'perspectives' },
        { label: 'Comparisons', value: 'comparisons' },
      ],
      defaultValue: 'headcode',
    }),
    author: SelectField({
      label: 'Author',
      options: [{ label: 'Markus Tripp', value: 'markus-tripp' }],
      defaultValue: 'markus-tripp',
    }),
    publishedAt: DateTimeField({
      label: 'Published At',
      description: 'Publication date shown on cards and article header.',
    }),
    readingTime: TextField({
      label: 'Reading Time (minutes)',
      description: 'Whole number of minutes, e.g. "6".',
    }),
    featured: CheckboxField({
      label: 'Featured',
      description: 'Highlights this article as the lead card on /articles.',
    }),
  },
}

export const text = {
  name: 'text',
  label: 'Text',
  description:
    'Markdown rich text with headings (## / ###), lists, links, blockquotes, horizontal rules, and fenced code blocks.',
  fields: {
    content: RichtextField({
      label: 'Content',
    }),
  },
}

export const snippet = {
  name: 'snippet',
  label: 'Command Snippet',
  description:
    'Copyable CLI command tabs (e.g. Claude Code, Codex, OpenCode) inside an article or page.',
  fields: {
    title: TextField({ label: 'Title' }),
    description: TextareaField({ label: 'Description' }),
    tabs: ListField({
      label: 'Tabs',
      description: 'One tab per CLI or tool, in order.',
      fields: {
        value: TextField({ label: 'Key' }),
        label: TextField({ label: 'Label' }),
        command: TextareaField({ label: 'Command' }),
      },
    }),
  },
}

export const code = {
  name: 'code',
  label: 'Code / Output Block',
  description:
    'Syntax-highlighted code or expected MCP response block with filename label.',
  fields: {
    filename: TextField({
      label: 'Filename / Label',
      description: 'Header label above the code block, e.g. "Expected MCP response".',
    }),
    language: TextField({
      label: 'Language',
      description: 'Language for highlighting, e.g. "bash", "json", "typescript", "text".',
    }),
    code: TextareaField({
      label: 'Code',
    }),
  },
}

export const image = {
  name: 'image',
  label: 'Image',
  description: 'Standalone figure with alt text and optional caption.',
  fields: {
    image: ImageField({ label: 'Image' }),
    alt: TextField({ label: 'Alt Text' }),
    caption: TextField({ label: 'Caption' }),
  },
}

export const llmsTxt = {
  name: 'llms-txt',
  label: 'llms.txt',
  description: 'Markdown served at /llms.txt for AI agents.',
  fields: {
    content: RichtextField({ label: 'Content' }),
  },
}

export type MetaData = InferFields<typeof meta.fields>
export type HomeHeroData = InferFields<typeof homeHero.fields>
export type FeatureRowData = InferFields<typeof featureRow.fields>
export type CtaBandData = InferFields<typeof ctaBand.fields>
export type ArticleMetaData = InferFields<typeof articleMeta.fields>
export type TextData = InferFields<typeof text.fields>
export type SnippetData = InferFields<typeof snippet.fields>
export type CodeData = InferFields<typeof code.fields>
export type ImageData = InferFields<typeof image.fields>
export type LlmsTxtData = InferFields<typeof llmsTxt.fields>
