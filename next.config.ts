import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  // A minimal server for the Docker image (Dockerfile, ADR 0001).
  output: 'standalone',
  // Image sizes are made by Payload at upload (ADR 0005).
  images: { unoptimized: true },
  // One Spanish 404 for addresses that match no route; the app has two root layouts.
  experimental: { globalNotFound: true },
  // Page 1 of each list is served by its /pagina/[page] route, so it is cached like the other pages
  // without reading the database at build time (ADR 0003).
  rewrites: async () => [
    { source: '/', destination: '/pagina/1' },
    { source: '/categoria/:slug', destination: '/categoria/:slug/pagina/1' },
  ],
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
