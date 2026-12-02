import type { CollectionConfig } from 'payload'

import { noteDraftSave, refreshSite } from '../lib/refreshSite'
import { slugify } from '../lib/slugify'
import { postBodyEditor } from './postBody'

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: { singular: 'Nota', plural: 'Notas' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['coverImage', 'title', 'status', 'categories', 'publishedAt', 'view'],
    pagination: { defaultLimit: 25 },
    components: { beforeListTable: ['/components/admin/PostFilters#PostFilters'] },
    // Payload's Preview button: opens the draft on its real page through the preview route.
    preview: ({ slug }) =>
      typeof slug === 'string'
        ? `/preview?${new URLSearchParams({ path: `/nota/${slug}`, previewSecret: process.env.PREVIEW_SECRET || '' })}`
        : null,
  },
  defaultSort: '-updatedAt',
  versions: { drafts: true },
  // Eliminar moves a post to the Papelera; deleting for good happens only there (#105).
  trash: true,
  fields: [
    {
      name: 'title',
      label: 'Título',
      type: 'text',
      required: true,
      admin: { components: { Cell: '/components/admin/PostTitleCell#PostTitleCell' } },
    },
    { name: 'summary', label: 'Bajada', type: 'textarea', required: true },
    {
      name: 'coverImage',
      label: 'Imagen principal',
      type: 'upload',
      relationTo: 'images',
      required: true,
    },
    { name: 'coverCaption', label: 'Epígrafe', type: 'text' },
    {
      name: 'body',
      label: 'Texto',
      type: 'richText',
      editor: postBodyEditor,
      admin: { className: 'post-body' },
    },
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
      label: 'Publicada',
      type: 'date',
      admin: {
        readOnly: true,
        position: 'sidebar',
        components: { Cell: '/components/admin/PostListCells#PublishedCell' },
      },
    },
    {
      name: 'slug',
      label: 'Dirección',
      type: 'text',
      unique: true,
      index: true,
      admin: { readOnly: true, position: 'sidebar' },
    },
    // List columns only (#105).
    {
      name: 'status',
      label: 'Estado',
      type: 'ui',
      admin: { components: { Cell: '/components/admin/PostListCells#PostStatusCell' } },
    },
    {
      name: 'view',
      label: 'En el sitio',
      type: 'ui',
      admin: { components: { Cell: '/components/admin/ViewOnSiteCell#ViewOnSiteCell' } },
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
                // A post in the Papelera can come back, so it keeps its address.
                trash: true,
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
