import { Suspense } from 'react'

import {
  getHeadcodeArticles,
  getHeadcodeGlobal,
} from '@/app/(site)/_lib/headcode'
import { siteVersion } from '@/app/(site)/_lib/version'
import { HomeView } from '@/app/(site)/_sections/home-sections'

export default function Page() {
  return (
    <Suspense>
      <HomePage />
    </Suspense>
  )
}

async function HomePage() {
  const version = await siteVersion()
  const [home, articles] = await Promise.all([
    getHeadcodeGlobal(version, 'home'),
    getHeadcodeArticles(version),
  ])
  return <HomeView bundle={home} articles={articles} />
}
