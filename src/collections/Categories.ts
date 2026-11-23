import type { CollectionConfig } from 'payload'

import { refreshSite } from '../lib/refreshSite'
import { slugify } from '../lib/slugify'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Categoría', plural: 'Categorías' },
  admin: { useAsTitle: 'name' },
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
    afterDelete: [refreshSite],
  },
}
