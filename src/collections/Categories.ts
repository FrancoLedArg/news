import { APIError, type CollectionConfig } from 'payload'

import { categoryIds, postsUsingCategory } from '../lib/categoryUsage'
import { refreshSite } from '../lib/refreshSite'
import { slugify } from '../lib/slugify'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Categoría', plural: 'Categorías' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'description', 'posts', 'slug'],
    components: {
      beforeListTable: ['/components/admin/CategoryListHint#CategoryListHint'],
      edit: { beforeDocumentControls: ['/components/admin/DeleteCategory#DeleteCategory'] },
    },
  },
  // Staff drag categories into the order the menu shows.
  orderable: true,
  // Deleting goes through the delete box (DeleteCategory), which moves the posts first.
  access: { delete: () => false },
  endpoints: [
    {
      path: '/:id/move-and-delete',
      method: 'post',
      handler: async (req) => {
        if (!req.user) throw new APIError('Inicie sesión para eliminar categorías.', 401)
        const { moveTo } = ((await req.json?.()) ?? {}) as { moveTo?: unknown }
        await req.payload.delete({
          collection: 'categories',
          id: Number(req.routeParams?.id),
          // The hook checks that the category exists and is another one.
          context: moveTo === undefined ? {} : { moveTo: Number(moveTo) },
          req,
        })
        return Response.json({ ok: true })
      },
    },
  ],
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true },
    {
      name: 'description',
      label: 'Descripción',
      type: 'text',
      maxLength: 160,
      admin: {
        description: 'Sale debajo del nombre y en Google.',
        components: { Description: '/components/admin/CharCount#CharCount' },
      },
    },
    {
      name: 'slug',
      label: 'Dirección',
      type: 'text',
      unique: true,
      index: true,
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'Cambia sola con el nombre. La anterior sigue funcionando.',
      },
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
    {
      name: 'posts',
      label: 'Notas',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: {
          Cell: '/components/admin/CategoryPosts#CategoryPostsCell',
          Field: '/components/admin/CategoryPosts#CategoryPostsField',
        },
      },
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
      // The delete box passes context.moveTo: its posts go to that category first, in the delete's transaction.
      async ({ id, req, context }) => {
        const deletedId = Number(id)
        const { live, drafts } = await postsUsingCategory(req.payload, deletedId, req)
        const moveTo = context.moveTo as number | undefined
        if (moveTo === undefined) {
          if (live.length + drafts.length === 0) return
          throw new APIError(
            'Hay notas en esta categoría. Elija a qué categoría pasarlas antes de eliminarla.',
            400,
          )
        }
        const [deleted, target] = await Promise.all(
          [deletedId, moveTo].map((categoryId) =>
            req.payload.findByID({
              collection: 'categories',
              id: categoryId,
              depth: 0,
              disableErrors: true,
              req,
            }),
          ),
        )
        if (!deleted || !target || moveTo === deletedId) {
          throw new APIError('Elija otra categoría para pasar las notas.', 400)
        }
        // The chosen one takes the deleted one's place (a post's first category is its main one), never twice.
        const swap = (refs: Parameters<typeof categoryIds>[0]) => {
          const ids = categoryIds(refs)
          return ids.includes(moveTo)
            ? ids.filter((c) => c !== deletedId)
            : ids.map((c) => (c === deletedId ? moveTo : c))
        }
        // Straight to the database: no post hooks, so no refresh per post and no new versions.
        for (const post of live) {
          await req.payload.db.updateOne({
            collection: 'posts',
            id: post.id,
            data: { categories: swap(post.categories) },
            req,
          })
        }
        for (const draft of drafts) {
          await req.payload.db.updateVersion({
            collection: 'posts',
            id: draft.id,
            versionData: { version: { categories: swap(draft.version.categories) } },
            req,
          })
        }
        // Its addresses now lead to the chosen one.
        await req.payload.db.updateOne({
          collection: 'categories',
          id: moveTo,
          data: {
            oldSlugs: [
              ...new Set([...(target.oldSlugs ?? []), deleted.slug, ...(deleted.oldSlugs ?? [])]),
            ].filter((slug) => slug && slug !== target.slug),
          },
          req,
        })
      },
    ],
    afterDelete: [refreshSite],
  },
}
