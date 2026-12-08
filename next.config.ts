import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  // A minimal server for the Docker image (Dockerfile, ADR 0001).
  output: 'standalone',
  // One WebP file per image, made at upload (#168).
  images: { unoptimized: true },
  // One Spanish 404 for addresses that match no route; each side of the app has its own root layout.
  // forbidden(): requireStaff's "no permission" screen (#167).
  experimental: { globalNotFound: true, authInterrupts: true },
  // Page 1 of each list is served by its /pagina/[page] route, so it is cached like the other pages
  // without reading the database at build time (ADR 0003).
  rewrites: async () => [
    { source: '/', destination: '/pagina/1' },
    { source: '/categoria/:slug', destination: '/categoria/:slug/pagina/1' },
  ],
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default nextConfig
