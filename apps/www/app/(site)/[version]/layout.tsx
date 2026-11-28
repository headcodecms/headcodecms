import type { Metadata } from 'next'
import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google'
import { Suspense } from 'react'

import { PreviewBar } from '@/app/(site)/_components/preview-bar'
import { getHeadcodeGlobal, getMeta } from '@/app/(site)/_lib/headcode'
import { pageMetadata, siteUrl } from '@/app/(site)/_lib/seo'
import { previewToken, siteVersion } from '@/app/(site)/_lib/version'
import { Footer } from '@/components/footer'
import { Header } from '@/components/header'

import '@/app/globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})
const instrumentSerif = Instrument_Serif({
  variable: '--font-instrument-serif',
  subsets: ['latin'],
  weight: '400',
  style: 'italic',
})

export const generateMetadata = async (): Promise<Metadata> => {
  const version = await siteVersion()
  const home = await getHeadcodeGlobal(version, 'home')
  const meta = home && getMeta(home)
  return {
    metadataBase: new URL(siteUrl),
    ...pageMetadata({
      title: meta?.title ?? 'Headcode CMS — Agentic Web CMS built on mstack',
      description:
        meta?.description ??
        'Open-source Rust MCP CMS with embedded Turso, OAuth 2.1, and a plain Next.js frontend.',
      path: '/',
    }),
    robots: version === 'live' ? undefined : { index: false, follow: false },
  }
}

export const generateStaticParams = () => [{ version: 'live' }]

const Preview = async () => {
  const token = previewToken(await siteVersion())
  return token ? <PreviewBar token={token} /> : null
}

export default function SiteLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable}`}
    >
      <body>
        <Suspense>
          <Preview />
        </Suspense>
        <Header />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  )
}
