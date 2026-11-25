import { FixedToolbarFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import type { CollectionConfig } from 'payload'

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
      edit: { PreviewButton: '/components/admin/PostPreviewButton#PostPreviewButton' },
    },
    // The Preview button opens the draft on its real page through the preview route.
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
      name: 'info',
      type: 'ui',
      admin: { components: { Field: '/components/admin/PostInfo#PostInfo' } },
    },
    {
      name: 'title',
      label: 'Título',
      type: 'text',
      required: true,
      admin: {
        components: {
          Label: { path: '/components/admin/FieldInfo#InfoLabel', clientProps: { spot: 'title' } },
        },
      },
    },
    {
      name: 'summary',
      label: 'Bajada',
      type: 'textarea',
      required: true,
      admin: {
        description: 'Una o dos frases que cuentan de qué se trata.',
        components: {
          Label: {
            path: '/components/admin/FieldInfo#InfoLabel',
            clientProps: { spot: 'summary' },
          },
        },
      },
    },
    {
      name: 'coverImage',
      label: 'Imagen principal',
      type: 'upload',
      relationTo: 'images',
      required: true,
      admin: {
        components: {
          Label: { path: '/components/admin/FieldInfo#InfoLabel', clientProps: { spot: 'cover' } },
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
      editor: lexicalEditor({
        features: ({ defaultFeatures }) => [...defaultFeatures, FixedToolbarFeature()],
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
