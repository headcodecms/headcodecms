import type { NextConfig } from 'next'

const backend = new URL(process.env.HEADCODE_URL ?? 'http://localhost:3080')
const backendPattern = {
  protocol: backend.protocol.replace(':', '') as 'http' | 'https',
  hostname: backend.hostname,
  ...(backend.port ? { port: backend.port } : {}),
  pathname: '/media/**',
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Allow Vercel Image Optimization to fetch originals from the Rust backend.
    remotePatterns: [backendPattern],
  },
}

export default nextConfig
