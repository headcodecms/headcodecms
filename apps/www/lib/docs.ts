// Docs navigation: groups of pages, in reading order. Prev/next links follow this order.
export type DocLink = { title: string; href: string; soon?: boolean }

export const docsNav: { group: string; pages: DocLink[] }[] = [
  { group: 'Start here', pages: [{ title: 'Introduction', href: '/docs' }] },
  {
    group: 'Installation',
    pages: [
      { title: 'Local', href: '/docs/install/local' },
      { title: 'Uncloud & Vercel', href: '/docs/install/vercel' },
      { title: 'Self-hosted', href: '/docs/install/self-hosted' },
    ],
  },
  {
    group: 'Using Headcode',
    pages: [
      { title: 'Connect your AI', href: '/docs/connect' },
      { title: 'Draft and publish', href: '/docs/publishing' },
      { title: 'Editors and roles', href: '/docs/editors' },
    ],
  },
  { group: 'Help', pages: [{ title: 'Troubleshooting', href: '/docs/troubleshooting' }] },
]

export const docsPages = docsNav.flatMap((g) => g.pages.map((p) => ({ ...p, group: g.group })))

export const repoUrl = 'https://github.com/headcodecms/headcodecms'
export const mstackRepoUrl = 'https://github.com/markustripp/mstack'
export const rmcpRepoUrl = 'https://github.com/modelcontextprotocol/rust-sdk'
const branch = 'main'
export const readmeUrl = `${repoUrl}/tree/${branch}#readme`
export const appUrl = (app: string) => `${repoUrl}/tree/${branch}/apps/${app}`

// The public demo: anyone can inspect the site, the admin, and the MCP server read-only.
export const demoUrl = 'https://v4.headcodecms.com'
export const demoMcpUrl = 'https://v4-api.headcodecms.com/mcp'
