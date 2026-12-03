import { APIError, type CollectionConfig, type Payload } from 'payload'

/** Posts that name this staff member as author, drafts included (and trashed ones, once posts have a trash). */
export const countPostsBy = async (payload: Payload, id: number | string) =>
  (await payload.count({ collection: 'posts', where: { author: { equals: id } }, trash: true }))
    .totalDocs

const isSelf = (user: { id: number | string } | null | undefined, id: unknown) =>
  id !== undefined && String(user?.id) === String(id)

const signedIn = ({ req }: { req: { user: unknown } }) => Boolean(req.user)

// Login is the email link and code from src/lib/staffLogin.ts, which also adds Better Auth's fields (ADR 0009).
export const Staff: CollectionConfig = {
  slug: 'staff',
  labels: { singular: 'Staff', plural: 'Staff' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'access'],
    description: 'Las personas que pueden entrar al panel.',
    // A person's page has no tab row: no "API", no "Editar" (#152).
    hideAPIURL: true,
    components: {
      Description: '/components/admin/StaffListDescription#StaffListDescription',
      edit: { beforeDocumentControls: ['/components/admin/StaffModified#StaffModified'] },
      views: { edit: { default: { tab: { condition: () => false } } } },
    },
  },
  auth: true,
  access: {
    // All staff can do everything (GLOSSARY); this replaces the plugin's role checks.
    admin: signedIn,
    read: signedIn,
    create: signedIn,
    update: signedIn,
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
            'No se puede eliminar: tiene notas. Para quitarle la entrada, quite su acceso.',
            403,
            null,
            true,
          )
        }
      },
    ],
    // Acceso off ends their open sessions; staffLogin refuses new ones (#113).
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        if (doc.access === false && previousDoc?.access !== false)
          await req.payload.delete({
            collection: 'sessions',
            where: { user: { equals: doc.id } },
            req,
          })
      },
    ],
  },
  fields: [
    // Better Auth's own name and email; staffLogin keeps these over the plugin's English copies.
    {
      name: 'name',
      label: 'Nombre',
      type: 'text',
      required: true,
      custom: { betterAuthFieldKey: 'name' },
    },
    {
      name: 'email',
      label: 'Correo',
      type: 'email',
      required: true,
      unique: true,
      custom: { betterAuthFieldKey: 'email' },
      // Better Auth looks emails up in lower case.
      hooks: {
        beforeValidate: [({ value }) => (typeof value === 'string' ? value.toLowerCase() : value)],
      },
    },
    {
      name: 'access',
      label: 'Acceso',
      type: 'checkbox',
      defaultValue: true,
      // Nobody can lock themselves out (#113).
      access: { update: ({ req, id }) => !isSelf(req.user, id) },
      admin: {
        condition: (data, _, { user }) => !isSelf(user, data?.id),
        components: {
          Cell: '/components/admin/AccessCell#AccessCell',
          Field: '/components/admin/StaffAccessCard#StaffAccessCard',
        },
      },
    },
    {
      name: 'deleteButton',
      type: 'ui',
      admin: {
        components: { Field: '/components/admin/StaffDelete#StaffDelete' },
      },
    },
  ],
}
