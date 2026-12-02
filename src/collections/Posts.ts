import type { CollectionConfig } from 'payload'

import { noteDraftSave, refreshSite } from '../lib/refreshSite'
import { slugify } from '../lib/slugify'
import { postBodyEditor } from './postBody'

const infoLabel = '/components/admin/PostForm#PostFieldLabel'
const charCount = '/components/admin/CharCount#CharCount'

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: { singular: 'Nota', plural: 'Notas' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['coverImage', 'title', 'status', 'categories', 'publishedAt', 'view'],
    pagination: { defaultLimit: 25 },
    components: {
      beforeListTable: ['/components/admin/PostFilters#PostFilters'],
      edit: { beforeDocumentControls: ['/components/admin/PostLabels#PostLabels'] },
    },
    // Payload's Preview button: opens the draft on its real page through the preview route.
    // "editar" gives the preview bar its "Volver a editar" link (#108).
    preview: ({ id, slug }) =>
      typeof slug === 'string'
        ? `/preview?${new URLSearchParams({
            path: `/nota/${slug}?${new URLSearchParams({ editar: String(id) })}`,
            previewSecret: process.env.PREVIEW_SECRET || '',
          })}`
        : null,
  },
  defaultSort: '-updatedAt',
  // Autosave keeps the preview on the latest text (#108). Scheduling stays off (#117).
  versions: { drafts: { autosave: true } },
  // Eliminar moves a post to the Papelera; deleting for good happens only there (#105).
  trash: true,
  // One column in the post page's order (#106), under the "Falta" box: Categorías, Título, Bajada, the author line,
  // the photo, Texto, Créditos de la nota.
  fields: [
    {
      name: 'missing',
      type: 'ui',
      admin: {
        disableListColumn: true,
        components: { Field: '/components/admin/PostForm#PostMissing' },
      },
    },
    {
      name: 'categories',
      label: 'Categorías',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      required: true,
      minRows: 1,
      admin: { description: 'La primera es la principal.', components: { Label: infoLabel } },
    },
    {
      name: 'title',
      label: 'Título',
      type: 'text',
      required: true,
      maxLength: 80,
      admin: {
        components: {
          Cell: '/components/admin/PostTitleCell#PostTitleCell',
          Label: infoLabel,
          Description: charCount,
        },
      },
    },
    {
      name: 'summary',
      label: 'Bajada',
      type: 'textarea',
      required: true,
      maxLength: 200,
      admin: { rows: 2, components: { Label: infoLabel, Description: charCount } },
    },
    {
      name: 'publishedAt',
      label: 'Publicada',
      type: 'date',
      admin: {
        readOnly: true,
        components: {
          Cell: '/components/admin/PostListCells#PublishedCell',
          // In the form: the read-only author line (Escrita por, the date, minutes of reading, the address).
          Field: '/components/admin/PostInfoLine#PostInfoLine',
        },
      },
    },
    {
      name: 'coverImage',
      label: 'Imagen principal',
      type: 'upload',
      relationTo: 'images',
      required: true,
      admin: { components: { Field: '/components/admin/CoverPhoto#CoverPhoto' } },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'coverCaption',
          label: 'Epígrafe',
          type: 'text',
          admin: { components: { Label: infoLabel } },
        },
        {
          name: 'photoCredit',
          label: 'Crédito de la foto',
          type: 'text',
          admin: { width: '280px', components: { Label: infoLabel } },
        },
      ],
    },
    {
      name: 'body',
      label: 'Texto',
      type: 'richText',
      editor: postBodyEditor,
      admin: { className: 'post-body' },
    },
    {
      name: 'credits',
      label: 'Créditos de la nota',
      type: 'text',
      admin: { components: { Label: infoLabel } },
    },
    // Set by the hooks below; the author line shows them.
    {
      name: 'author',
      label: 'Autor',
      type: 'relationship',
      relationTo: 'staff',
      admin: { readOnly: true, hidden: true },
    },
    {
      name: 'slug',
      label: 'Dirección',
      type: 'text',
      unique: true,
      index: true,
      admin: { readOnly: true, hidden: true },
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
