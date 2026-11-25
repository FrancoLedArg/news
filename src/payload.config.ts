import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { es } from '@payloadcms/translations/languages/es'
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
import { migrations } from './migrations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Staff.slug,
    dateFormat: 'dd/MM/yyyy HH:mm',
    meta: { titleSuffix: ' · BOTICA' },
    components: {
      graphics: {
        Logo: '/components/admin/BoticaLogo#BoticaLogo',
        Icon: '/components/admin/BoticaLogo#BoticaIcon',
      },
      beforeNavLinks: ['/components/admin/StaffNav#KeepNavOpen'],
      afterNavLinks: [
        { path: '/components/admin/StaffNav#StaffNavGroups', clientProps: { adsMapPath } },
      ],
      views: {
        dashboard: { Component: '/components/admin/StaffHome#StaffHome' },
        adsMap: { Component: '/components/AdsMap/AdsMapView#AdsMapView', path: adsMapPath },
      },
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Posts, Images, Categories, Staff, Blocks],
  globals: [Readings],
  // Payload's own words in Spanish too (#70).
  i18n: {
    supportedLanguages: { es },
    fallbackLanguage: 'es',
    // Shown on every refused publish; Payload's own wording uses "tú" (#76: formal Spanish in the admin).
    translations: { es: { general: { correctInvalidFields: 'Corrija los campos marcados.' } } },
  },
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
    // Development pushes schema changes itself; production applies the committed migrations (ADR 0004).
    prodMigrations: migrations,
  }),
  sharp,
  plugins: [],
})
