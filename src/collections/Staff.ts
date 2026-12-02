import { APIError, type CollectionConfig, type Payload } from 'payload'

/** Posts that name this staff member as author, drafts included (and trashed ones, once posts have a trash). */
export const countPostsBy = async (payload: Payload, id: number | string) =>
  (await payload.count({ collection: 'posts', where: { author: { equals: id } }, trash: true }))
    .totalDocs

const isSelf = (user: { id: number | string } | null | undefined, id: unknown) =>
  id !== undefined && String(user?.id) === String(id)

// shortcut: password login is local scaffolding only; ADR 0009's email-link login replaces it before launch.
export const Staff: CollectionConfig = {
  slug: 'staff',
  labels: { singular: 'Staff', plural: 'Staff' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'access'],
  },
  auth: true,
  access: {
    // With an id, Payload asks about one person, and the answer also hides its own Delete for them.
    delete: async ({ req, id }) => {
      if (!req.user) return false
      if (id === undefined) return { id: { not_equals: req.user.id } }
      return !isSelf(req.user, id) && (await countPostsBy(req.payload, id)) === 0
    },
  },
  hooks: {
    // Bulk deletes ask access without an id, so the posts rule is checked again per person.
    beforeDelete: [
      async ({ req, id }) => {
        if (await countPostsBy(req.payload, id)) {
          throw new APIError(
            'No se puede eliminar: tiene notas. Puede apagar su Acceso.',
            403,
            null,
            true,
          )
        }
      },
    ],
    beforeLogin: [
      ({ user }) => {
        // Runs after the password check, so it never tells a stranger the account exists.
        if (user.access === false)
          throw new APIError('Esta cuenta no tiene acceso al panel.', 403, null, true)
      },
    ],
  },
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true },
    // Payload merges this into its own auth email field; only the label changes.
    { name: 'email', label: 'Correo', type: 'email', required: true },
    {
      name: 'access',
      label: 'Acceso',
      type: 'checkbox',
      defaultValue: true,
      // Nobody can lock themselves out (#113).
      access: { update: ({ req, id }) => !isSelf(req.user, id) },
      admin: {
        position: 'sidebar',
        description: 'Apagado: no puede entrar al panel. Su nombre sigue en sus notas.',
        condition: (data, _, { user }) => !isSelf(user, data?.id),
        components: { Cell: '/components/admin/AccessCell#AccessCell' },
      },
    },
    {
      name: 'deleteButton',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '/components/admin/StaffDelete#StaffDelete' },
      },
    },
  ],
}
