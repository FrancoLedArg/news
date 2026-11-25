import { APIError, type CollectionConfig } from 'payload'

import { refreshSite } from '../lib/refreshSite'
import { slugify } from '../lib/slugify'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Categoría', plural: 'Categorías' },
  admin: {
    group: 'Contenido',
    useAsTitle: 'name',
  },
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
    {
      // Addresses this category had before a rename; they redirect to the current one.
      name: 'oldSlugs',
      label: 'Direcciones anteriores',
      type: 'text',
      hasMany: true,
      // Only this file's hooks write it, so no request can plant a redirect.
      access: { create: () => false, update: () => false },
      admin: { position: 'sidebar' },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        if (!data.name) return data
        data.slug = slugify(data.name)
        // "Política" and "Politica" make the same address; say so instead of the database's unique-slug error.
        const { totalDocs } = await req.payload.count({
          collection: 'categories',
          where: {
            slug: { equals: data.slug },
            // A condition on an undefined id matches nothing, so leave it out on create.
            ...(originalDoc?.id && { id: { not_equals: originalDoc.id } }),
          },
          req,
        })
        if (totalDocs > 0) {
          throw new APIError(
            'Ya hay una categoría con ese nombre o uno casi igual. Elija otro nombre.',
            400,
          )
        }
        // A rename keeps the old address; renaming back drops it.
        const previous: string[] = data.oldSlugs ?? originalDoc?.oldSlugs ?? []
        const renamedFrom =
          originalDoc?.slug && originalDoc.slug !== data.slug ? [originalDoc.slug] : []
        data.oldSlugs = [...previous, ...renamedFrom].filter(
          (slug, i, all) => slug !== data.slug && all.indexOf(slug) === i,
        )
        // An address someone else used to have now belongs to this category, so their redirect stops.
        const { docs: formerOwners } = await req.payload.find({
          collection: 'categories',
          where: { oldSlugs: { equals: data.slug } },
          pagination: false,
          req,
        })
        for (const owner of formerOwners) {
          if (owner.id === originalDoc?.id) continue
          await req.payload.update({
            collection: 'categories',
            id: owner.id,
            data: { oldSlugs: owner.oldSlugs?.filter((slug) => slug !== data.slug) },
            req,
          })
        }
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
            'Hay notas en esta categoría. Primero pase esas notas a otra categoría y después bórrela.',
            400,
          )
        }
      },
    ],
    afterDelete: [refreshSite],
  },
}
