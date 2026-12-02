import type { CollectionConfig } from 'payload'

import { noteDraftSave, refreshSite } from '../lib/refreshSite'
import { slugify } from '../lib/slugify'

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: { singular: 'Nota', plural: 'Notas' },
  admin: {
    useAsTitle: 'title',
    // Payload's Preview button: opens the draft on its real page through the preview route.
    preview: ({ slug }) =>
      typeof slug === 'string'
        ? `/preview?${new URLSearchParams({ path: `/nota/${slug}`, previewSecret: process.env.PREVIEW_SECRET || '' })}`
        : null,
  },
  versions: { drafts: true },
  fields: [
    { name: 'title', label: 'Título', type: 'text', required: true },
    { name: 'summary', label: 'Bajada', type: 'textarea', required: true },
    {
      name: 'coverImage',
      label: 'Imagen principal',
      type: 'upload',
      relationTo: 'images',
      required: true,
    },
    { name: 'coverCaption', label: 'Epígrafe', type: 'text' },
    { name: 'body', label: 'Texto', type: 'richText' },
    {
      name: 'categories',
      label: 'Categorías',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      required: true,
      minRows: 1,
    },
    {
      name: 'author',
      label: 'Autor',
      type: 'relationship',
      relationTo: 'staff',
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'publishedAt',
      label: 'Fecha de publicación',
      type: 'date',
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'slug',
      label: 'Dirección',
      type: 'text',
      unique: true,
      index: true,
      admin: { readOnly: true, position: 'sidebar' },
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
    beforeOperation: [noteDraftSave],
    afterChange: [refreshSite],
    afterDelete: [refreshSite],
  },
}
