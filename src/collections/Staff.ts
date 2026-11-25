import type { CollectionConfig } from 'payload'

// shortcut: password login is local scaffolding only; ADR 0009's email-link login replaces it before launch.
export const Staff: CollectionConfig = {
  slug: 'staff',
  labels: { singular: 'Staff', plural: 'Staff' },
  admin: {
    group: false,
    useAsTitle: 'name',
  },
  auth: true,
  fields: [{ name: 'name', label: 'Nombre', type: 'text', required: true }],
}
