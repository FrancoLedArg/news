import { postgresAdapter } from '@payloadcms/db-postgres'
import { resendAdapter } from '@payloadcms/email-resend'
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
import { adsMapPath, endedAdsPath } from './lib/adsMap'
import { staffLogin } from './lib/staffLogin'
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
      graphics: { Icon: '/components/admin/BoticaMark#BoticaMark' },
      views: {
        dashboard: { Component: '/components/admin/StartScreen#StartScreen' },
        adsMap: {
          Component: '/components/AdsMap/AdsMapView#AdsMapView',
          path: adsMapPath,
          exact: true,
        },
        endedAds: { Component: '/components/AdsMap/AdsMapView#EndedAdsView', path: endedAdsPath },
        stats: { Component: '/components/admin/Stats/StatsView#StatsView', path: statsPath },
      },
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Staff, Categories, Posts, Images, Blocks],
  globals: [Readings],
  // The admin is Spanish only (spec #127): formal neutral Spanish, no voseo.
  i18n: {
    supportedLanguages: { es },
    fallbackLanguage: 'es',
    translations: {
      // Payload's Spanish is mostly formal; these fix the strings staff see often that use "tú" or read wrong.
      es: {
        authentication: {
          loggedOutInactivity: 'Su sesión se cerró por inactividad.',
          loggedOutSuccessfully: 'Su sesión se cerró correctamente.',
          youAreInactive:
            'Hace un rato que no hay actividad y, por seguridad, la sesión se cerrará en breve. ¿Desea mantenerla abierta?',
        },
        error: { correctInvalidFields: 'Corrija los campos con errores.' },
        // The tooltips on a photo's card in the text say what the card's buttons say (#107).
        fields: { editRelationship: 'Editar datos', swapUpload: 'Cambiar', removeUpload: 'Quitar' },
        upload: {
          dragAndDrop: 'arrastre y suelte un archivo',
          selectFile: 'Seleccione un archivo',
        },
        version: {
          unpublishedSuccessfully: 'Se despublicó correctamente.',
          // The form's status speaks like the post list (#106): Borrador, Pendiente, Publicada.
          changed: 'Pendiente',
          published: 'Publicada',
        },
        general: {
          changesNotSaved: 'Sus cambios no se guardaron. Si sale ahora, se perderán.',
          unsavedChanges: 'Tiene cambios sin guardar. Guárdelos o descártelos antes de continuar.',
          resetPreferencesDescription:
            'Esto devolverá todas sus preferencias a los valores predeterminados.',
          // It is always the Papelera, never "basura", and deleting there is "para siempre" (#105).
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
  // Without an email service (local development) Payload logs instead, and the login prints its link and code.
  email: process.env.RESEND_API_KEY
    ? resendAdapter({
        apiKey: process.env.RESEND_API_KEY,
        defaultFromAddress: process.env.EMAIL_FROM_ADDRESS || '',
        defaultFromName: 'BOTICA',
      })
    : undefined,
  // An empty database has no staff, and the email login has no sign-up: this lets the first person in.
  onInit: async (payload) => {
    const email = process.env.FIRST_STAFF_EMAIL
    if (email && (await payload.count({ collection: 'staff' })).totalDocs === 0)
      await payload.create({ collection: 'staff', data: { name: email.split('@')[0]!, email } })
  },
  sharp,
  plugins: [staffLogin],
}).then((config) => {
  // The editor's words (#107). Lexical merges its own words over i18n.translations, so these go in once it is built.
  const lexical = (
    config.i18n.translations.es as unknown as {
      lexical: Record<string, { label: string; label2?: string }>
    }
  ).lexical
  lexical.paragraph.label = lexical.paragraph.label2 = 'Párrafo'
  lexical.heading.label = 'Subtítulo'
  lexical.upload.label = 'Foto'
  return config
})
