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
      },
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Staff, Categories, Posts, Images, Blocks],
  globals: [Readings],
  i18n: {
    translations: {
      // The draft preview button's label, as staff call it (#54).
      en: { version: { preview: 'Vista previa' } },
      // It is always the Papelera, never "basura", and deleting there is "para siempre" (#105).
      es: {
        general: {
          trash: 'Papelera',
          emptyTrashLabel: 'Vaciar la papelera de {{label}}',
          aboutToPermanentlyDelete:
            'Está a punto de eliminar para siempre <1>{{title}}</1> ({{label}}). ¿Desea continuar?',
          aboutToPermanentlyDeleteTrash:
            'Está a punto de eliminar para siempre <0>{{count}}</0> <1>{{label}}</1> de la papelera. ¿Desea continuar?',
          permanentlyDelete: 'Eliminar para siempre',
        },
      },
    },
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
    beforeSchemaInit: [readerTables],
    // Development pushes schema changes itself; production applies the committed migrations (ADR 0004).
    prodMigrations: migrations,
  }),
  sharp,
  plugins: [],
}).then((config) => {
  // The editor's words (#107). Lexical merges its own words over i18n.translations, so these go in once it is built.
  for (const language of ['en', 'es'] as const) {
    const lexical = (
      config.i18n.translations[language] as unknown as {
        lexical: Record<string, { label: string; label2?: string }>
      }
    ).lexical
    lexical.paragraph.label = lexical.paragraph.label2 = 'Párrafo'
    lexical.heading.label = 'Subtítulo'
    lexical.upload.label = 'Foto'
  }
  return config
})
