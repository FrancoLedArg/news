import {
  BlocksFeature,
  FixedToolbarFeature,
  lexicalEditor,
  UploadFeature,
} from '@payloadcms/richtext-lexical'
import type {
  CollectionConfig,
  RichTextFieldValidation,
  TextFieldSingleValidation,
  UploadFieldSingleValidation,
} from 'payload'
import { extractID, richText, text, upload } from 'payload/shared'

import {
  bodyProblem,
  highlightProblem,
  lowerFirst,
  maxHighlightWords,
  minPhotoWidth,
  photoProblem,
  summaryMax,
  titleMax,
} from '../lib/postComplete'
import { readingTime } from '../lib/readingTime'
import { refreshSite } from '../lib/refreshSite'
import { slugify } from '../lib/slugify'

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: { singular: 'Nota', plural: 'Notas' },
  admin: {
    group: 'Contenido',
    useAsTitle: 'title',
    hideAPIURL: true,
    defaultColumns: ['coverImage', 'title', '_status', 'categories', 'publishedAt'],
    components: {
      // The draft's real page opens from the "Vista previa" tab, not from a button at the top (#79).
      edit: { PreviewButton: '/components/admin/SitePreview#NoPreviewButton' },
    },
    // "Ver la página completa" opens the draft on its real page through the preview route.
    preview: ({ slug }) =>
      typeof slug === 'string'
        ? `/preview?${new URLSearchParams({ path: `/nota/${slug}`, previewSecret: process.env.PREVIEW_SECRET || '' })}`
        : null,
  },
  defaultSort: '-updatedAt',
  // Autosave keeps a draft every 2 seconds, so closing the browser loses nothing (#70).
  versions: { drafts: { autosave: { interval: 2000 } } },
  fields: [
    {
      name: 'missing',
      type: 'ui',
      admin: { components: { Field: '/components/admin/MissingList#MissingList' } },
    },
    // Two tabs (#68): the fields, and the post drawn in every place it appears. Unnamed tabs keep the data as it was.
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Edición',
          fields: [
            {
              name: 'info',
              type: 'ui',
              admin: { components: { Field: '/components/admin/PostInfo#PostInfo' } },
            },
            {
              name: 'title',
              label: 'Título',
              type: 'text',
              required: true,
              maxLength: titleMax,
              admin: {
                components: {
                  Label: {
                    path: '/components/admin/FieldInfo#InfoLabel',
                    clientProps: { spot: 'title' },
                  },
                  afterInput: ['/components/admin/CharCount#CharCount'],
                },
              },
            },
            {
              name: 'highlight',
              label: 'Palabra resaltada',
              type: 'text',
              required: true,
              validate: ((value, options) => {
                const base = text(value, options)
                if (base !== true || !value) return base
                return (
                  highlightProblem(value, (options.siblingData as { title?: string }).title) ?? true
                )
              }) satisfies TextFieldSingleValidation,
              admin: {
                description: `De 1 a ${maxHighlightWords} palabras del título, escritas igual que en el título.`,
              },
            },
            {
              name: 'summary',
              label: 'Bajada',
              type: 'textarea',
              required: true,
              maxLength: summaryMax,
              admin: {
                description: 'Una o dos frases que cuentan de qué se trata.',
                components: {
                  Label: {
                    path: '/components/admin/FieldInfo#InfoLabel',
                    clientProps: { spot: 'summary' },
                  },
                  afterInput: ['/components/admin/CharCount#CharCount'],
                },
              },
            },
            {
              name: 'coverImage',
              label: 'Imagen principal',
              type: 'upload',
              relationTo: 'images',
              required: true,
              // Payload has no minimum size for uploads; the photo must be big enough for the widest shape (#68).
              validate: (async (value, options) => {
                const base = await upload(value, options)
                if (base !== true || !value) return base
                const image = await options.req.payload.findByID({
                  collection: 'images',
                  id: extractID(value as number | { id: number }),
                  depth: 0,
                  disableErrors: true,
                  req: options.req,
                })
                const problem = photoProblem(image?.width)
                return problem ? `La imagen principal ${lowerFirst(problem)}` : true
              }) satisfies UploadFieldSingleValidation,
              admin: {
                description: `Al menos ${minPhotoWidth} px de ancho. En «Editar imagen», el punto focal marca lo que siempre queda a la vista al recortarla.`,
                components: {
                  Label: {
                    path: '/components/admin/FieldInfo#InfoLabel',
                    clientProps: { spot: 'cover' },
                  },
                  afterInput: ['/components/admin/CoverPreview#CoverPreview'],
                },
              },
            },
            {
              name: 'coverCaption',
              label: 'Epígrafe',
              type: 'text',
              admin: {
                description: 'Una línea: qué se ve o quién sacó la foto.',
                components: {
                  Label: {
                    path: '/components/admin/FieldInfo#InfoLabel',
                    clientProps: { spot: 'caption' },
                  },
                },
              },
            },
            {
              name: 'body',
              label: 'Texto',
              type: 'richText',
              // Payload's own message for an incomplete block is in English; ours comes first, in Spanish.
              validate: (async (value, options) =>
                bodyProblem(value as Parameters<typeof bodyProblem>[0]) ??
                richText(value, options)) satisfies RichTextFieldValidation,
              editor: lexicalEditor({
                features: ({ defaultFeatures }) => [
                  ...defaultFeatures,
                  FixedToolbarFeature(),
                  UploadFeature({
                    collections: {
                      images: {
                        fields: [{ name: 'caption', label: 'Epígrafe (opcional)', type: 'text' }],
                      },
                    },
                  }),
                  // Their required fields are checked on publish only, like the rest of the form (#69).
                  BlocksFeature({
                    blocks: [
                      {
                        slug: 'question',
                        interfaceName: 'QuestionBlock',
                        labels: { singular: 'Pregunta', plural: 'Preguntas' },
                        fields: [
                          {
                            name: 'question',
                            label: 'Pregunta',
                            type: 'text',
                            required: true,
                            admin: { description: 'La respuesta son los párrafos que siguen.' },
                          },
                        ],
                      },
                      {
                        slug: 'quote',
                        interfaceName: 'QuoteBlock',
                        labels: { singular: 'Cita', plural: 'Citas' },
                        fields: [
                          { name: 'quote', label: 'Frase', type: 'textarea', required: true },
                          { name: 'author', label: 'Quién lo dijo', type: 'text', required: true },
                        ],
                      },
                    ],
                  }),
                ],
              }),
            },
            {
              name: 'categories',
              label: 'Categorías',
              type: 'relationship',
              relationTo: 'categories',
              hasMany: true,
              required: true,
              minRows: 1,
              admin: {
                description: 'Al menos una. La primera es la principal.',
                components: {
                  Label: {
                    path: '/components/admin/FieldInfo#InfoLabel',
                    clientProps: { spot: 'categories' },
                  },
                },
              },
            },
            {
              name: 'credits',
              label: 'Créditos',
              type: 'text',
              admin: { description: 'Opcional. Por ejemplo: «Entrevista y fotos: Ana Díaz».' },
            },
          ],
        },
        {
          label: 'Vista previa',
          fields: [
            {
              name: 'preview',
              type: 'ui',
              admin: { components: { Field: '/components/admin/SitePreview#PreviewTab' } },
            },
          ],
        },
      ],
    },
    {
      name: 'readingTime',
      label: 'Minutos de lectura',
      type: 'number',
      admin: { hidden: true },
    },
    {
      name: 'author',
      label: 'Autor',
      type: 'relationship',
      relationTo: 'staff',
      admin: { hidden: true },
    },
    {
      name: 'publishedAt',
      label: 'Fecha de publicación',
      type: 'date',
      admin: { hidden: true },
    },
    {
      name: 'slug',
      label: 'Dirección',
      type: 'text',
      unique: true,
      index: true,
      admin: { hidden: true },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, operation, req }) => {
        if (operation === 'create' && req.user) data.author = req.user.id

        // On "Duplicate", Payload passes the source post as originalDoc; a copy is a new post.
        const previous = operation === 'create' ? undefined : originalDoc

        data.readingTime = readingTime('body' in data ? data.body : previous?.body)

        // publishedAt is also the "has been published" marker: set once, never changed.
        const publishedAt = previous?.publishedAt
        if (publishedAt) data.publishedAt = publishedAt
        else data.publishedAt = data._status === 'published' ? new Date().toISOString() : null

        if (publishedAt) {
          data.slug = previous.slug
        } else {
          const title = data.title ?? previous?.title
          if (title) {
            const base = slugify(title)
            let slug = base
            for (let n = 2; ; n++) {
              const taken = await req.payload.count({
                collection: 'posts',
                where: {
                  slug: { equals: slug },
                  ...(previous?.id && { id: { not_equals: previous.id } }),
                },
                req,
              })
              if (taken.totalDocs === 0) break
              slug = `${base}-${n}`
            }
            data.slug = slug
          }
        }
        return data
      },
    ],
    // Payload's afterChange doesn't say whether a save was a draft; beforeOperation does, so it marks the request.
    beforeOperation: [
      ({ args, operation, req }) => {
        if ((operation === 'create' || operation === 'update') && args.draft)
          req.context.draftSave = true
      },
    ],
    // A draft save changes nothing readers see; with autosave every 2 seconds, refreshing would be constant.
    afterChange: [({ req }) => (req.context.draftSave ? undefined : refreshSite({ req }))],
    afterDelete: [refreshSite],
  },
}
