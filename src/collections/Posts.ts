import { revalidatePath } from 'next/cache'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionConfig,
} from 'payload'

import { slugify } from '../lib/slugify'

// Next.js caches the public page (ADR 0003). revalidatePath throws outside a Next.js request
// (scripts, tests), so a failure is logged and never fails the save.
const refreshPages: CollectionAfterChangeHook = ({ doc, previousDoc, req }) => {
  for (const slug of new Set([doc.slug, previousDoc?.slug])) {
    if (!slug) continue
    try {
      revalidatePath(`/nota/${slug}`)
    } catch (error) {
      req.payload.logger.error({ err: error, slug }, 'Could not refresh the cached post page')
    }
  }
  return doc
}

const refreshDeletedPage: CollectionAfterDeleteHook = ({ doc, req }) => {
  try {
    revalidatePath(`/nota/${doc.slug}`)
  } catch (error) {
    req.payload.logger.error(
      { err: error, slug: doc.slug },
      'Could not refresh the cached post page',
    )
  }
}

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: { singular: 'Nota', plural: 'Notas' },
  admin: { useAsTitle: 'title' },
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

        // publishedAt is also the "has been published" marker: set once, never changed.
        const publishedAt = originalDoc?.publishedAt
        if (publishedAt) data.publishedAt = publishedAt
        else if (data._status === 'published') data.publishedAt = new Date().toISOString()

        if (publishedAt) {
          data.slug = originalDoc.slug
        } else {
          const title = data.title ?? originalDoc?.title
          if (title) {
            const base = slugify(title)
            let slug = base
            for (let n = 2; ; n++) {
              const taken = await req.payload.count({
                collection: 'posts',
                where: {
                  slug: { equals: slug },
                  ...(originalDoc?.id && { id: { not_equals: originalDoc.id } }),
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
    afterChange: [refreshPages],
    afterDelete: [refreshDeletedPage],
  },
}
