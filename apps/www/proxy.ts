import { NextResponse, type NextRequest } from 'next/server'

const wantsMarkdown = (req: NextRequest) =>
  req.nextUrl.searchParams.has('md') ||
  (req.headers.get('accept') ?? '')
    .split(',')
    .some((type) => type.split(';')[0].trim().toLowerCase() === 'text/markdown')

export default function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl
  // Preserve editor deep links and one-time invites on the CMS origin.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const url = new URL(process.env.HEADCODE_URL ?? 'http://localhost:3080')
    url.pathname = pathname
    url.search = req.nextUrl.search
    return NextResponse.redirect(url)
  }

  // Site pages live under app/(site)/[version]: `live`, or `preview-<token>`
  // for /preview/<token>/... (the draft, for everyone with the link).
  const preview = /^\/preview\/([A-Za-z0-9_-]+)(\/.*)?$/.exec(pathname)
  const version = preview ? `preview-${preview[1]}` : 'live'
  const path = preview ? (preview[2] ?? '') : pathname === '/' ? '' : pathname
  const url = req.nextUrl.clone()

  // `?md` and `Accept: text/markdown` serve the agent-readable page version.
  if (path !== '/llms.txt' && wantsMarkdown(req)) {
    url.pathname = `/${version}/headcode-markdown.txt${path}`
    url.search = ''
  } else url.pathname = `/${version}${path}`
  const res = NextResponse.rewrite(url)
  if (preview) {
    // The token stays on this site and out of search engines.
    res.headers.set('Referrer-Policy', 'same-origin')
    res.headers.set('X-Robots-Tag', 'noindex, nofollow')
  }
  return res
}

// Every site page, the preview, and the admin. Not: Next.js internals, API
// routes (revalidate), and files with an extension (public assets,
// robots.txt, sitemap.xml) except /llms.txt.
export const config = {
  matcher: [
    '/((?!_next/|api/|.*\\.[a-z0-9]+$).*)',
    '/llms.txt',
    '/preview/:token/llms.txt',
  ],
}
