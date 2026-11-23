import { APIError, type CollectionConfig } from 'payload'

import { refreshSite } from '../lib/refreshSite'
import { slugify } from '../lib/slugify'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Categoría', plural: 'Categorías' },
  admin: { useAsTitle: 'name' },
  // Staff drag categories into the order the menu shows.
  orderable: true,
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true },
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
      ({ data }) => {
        if (data.name) data.slug = slugify(data.name)
        return data
      },
    ],
    afterChange: [refreshSite],
    beforeDelete: [
      async ({ id, req }) => {
        // A post uses it if its readers' copy (posts) or its newest draft (versions) has it.
        const [inPosts, inDrafts] = await Promise.all([
          req.payload.count({ collection: 'posts', where: { categories: { in: [id] } }, req }),
          req.payload.countVersions({
            collection: 'posts',
            where: { latest: { equals: true }, 'version.categories': { in: [id] } },
            req,
          }),
        ])
        if (inPosts.totalDocs + inDrafts.totalDocs > 0) {
          throw new APIError(
            'Hay notas en esta categoría. Primero pasá esas notas a otra categoría y después borrala.',
            400,
          )
        }
      },
    ],
    afterDelete: [refreshSite],
  },
}
