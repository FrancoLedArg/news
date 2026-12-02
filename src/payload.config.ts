import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Blocks } from './collections/Blocks'
import { Categories } from './collections/Categories'
import { Images } from './collections/Images'
import { Posts } from './collections/Posts'
import { Staff } from './collections/Staff'
import { Readings } from './globals/Readings'
import { adsMapPath } from './lib/adsMap'
import { readerTables } from './lib/readerCounts'
import { statsPath } from './lib/stats'
import { migrations } from './migrations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Staff.slug,
    components: {
      Nav: '/components/admin/AdminNav#AdminNav',
      views: {
        adsMap: { Component: '/components/AdsMap/AdsMapView#AdsMapView', path: adsMapPath },
        stats: { Component: '/components/admin/Stats/StatsView#StatsView', path: statsPath },
      },
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Staff, Categories, Posts, Images, Blocks],
  globals: [Readings],
  // The draft preview button's label, as staff call it (#54).
  i18n: { translations: { en: { version: { preview: 'Vista previa' } } } },
  editor: lexicalEditor(),
  // Pages use the Local API (ADR 0007); an unused public GraphQL API is only attack surface.
  graphQL: { disable: true },
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
    beforeSchemaInit: [readerTables],
    // Development pushes schema changes itself; production applies the committed migrations (ADR 0004).
    prodMigrations: migrations,
  }),
  sharp,
  plugins: [],
})
