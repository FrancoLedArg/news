import type { CollectionConfig, Validate } from 'payload'
import { generateKeyBetween } from 'payload/shared'

import { argentinaDay } from '../lib/blockStatus'
import { refreshSite } from '../lib/refreshSite'

const isAd = (data: Partial<{ type: unknown }> | undefined) => data?.type === 'ad'
const isSide = (data: Partial<{ location: unknown }> | undefined) => data?.location === 'side'

// An ad runs exactly the days it was paid for, so it can't be saved open-ended.
const runDate: Validate<string | Date | null | undefined> = (value, { siblingData }) => {
  const { type, startDate, endDate } = siblingData as {
    type?: string
    startDate?: string | null
    endDate?: string | null
  }
  if (!value && type === 'ad') return 'Una publicidad necesita fecha de inicio y de fin.'
  if (startDate && endDate && argentinaDay(new Date(endDate)) < argentinaDay(new Date(startDate))) {
    return 'La fecha de fin no puede ser anterior a la de inicio.'
  }
  return true
}

// Hidden fields are still validated, so "required" depends on the type.
const requiredFor =
  (type: string, message: string): Validate<string | null | undefined> =>
  (value, { siblingData }) =>
    (siblingData as { type?: string }).type !== type || Boolean(value) || message

// Links end up on the public pages; only web addresses, never javascript: or similar.
const webAddress: Validate<string | null | undefined> = (value) => {
  if (!value) return true
  try {
    if (['http:', 'https:'].includes(new URL(value).protocol)) return true
  } catch {}
  return 'Escribí una dirección completa, que empiece con https://'
}

const dayPicker = { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd/MM/yyyy' } } as const

export const Blocks: CollectionConfig = {
  slug: 'blocks',
  labels: { singular: 'Bloque', plural: 'Bloques' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'type', 'location', 'status'] },
  // Staff drag blocks into the order the site shows; order is shared by both locations, read per location.
  // shortcut: location and order are set in the form and the list, until the ads map (#57) takes them over.
  orderable: true,
  fields: [
    {
      name: 'type',
      label: 'Tipo',
      type: 'select',
      required: true,
      defaultValue: 'ad',
      options: [
        { label: 'Publicidad', value: 'ad' },
        { label: 'Promoción propia', value: 'promo' },
      ],
    },
    {
      name: 'advertiser',
      label: 'Anunciante',
      type: 'text',
      admin: { condition: (_, siblingData) => isAd(siblingData) },
      validate: requiredFor('ad', 'Escribí el nombre del anunciante.'),
    },
    {
      name: 'name',
      label: 'Nombre (solo lo ve el equipo)',
      type: 'text',
      admin: { condition: (_, siblingData) => !isAd(siblingData) },
      validate: requiredFor('promo', 'Escribí un nombre para la promoción.'),
    },
    // What the admin list shows: the advertiser for an ad, the name for a promo.
    { name: 'title', type: 'text', admin: { hidden: true } },
    { name: 'image', label: 'Imagen', type: 'upload', relationTo: 'images', required: true },
    { name: 'link', label: 'Enlace', type: 'text', validate: webAddress },
    {
      type: 'row',
      fields: [
        {
          name: 'startDate',
          label: 'Desde',
          type: 'date',
          admin: dayPicker,
          validate: runDate,
        },
        { name: 'endDate', label: 'Hasta', type: 'date', admin: dayPicker, validate: runDate },
      ],
    },
    {
      name: 'active',
      label: 'Activa',
      type: 'checkbox',
      defaultValue: true,
      // A copy starts hidden, so staff can change it before readers see it.
      hooks: { beforeDuplicate: [() => false] },
    },
    {
      name: 'location',
      label: 'Ubicación',
      type: 'select',
      required: true,
      defaultValue: 'side',
      options: [
        { label: 'Banner', value: 'banner' },
        { label: 'Columna lateral', value: 'side' },
      ],
    },
    {
      name: 'slots',
      label: 'Alto (en espacios)',
      type: 'number',
      required: true,
      defaultValue: 1,
      min: 1,
      admin: { step: 1, condition: (_, siblingData) => isSide(siblingData) },
      validate: (value: number | null | undefined) =>
        (Number.isInteger(value) && value! >= 1) || 'El alto es un número entero, de 1 o más.',
    },
    {
      name: 'phoneImage',
      label: 'Imagen para celulares (opcional)',
      type: 'upload',
      relationTo: 'images',
      admin: { condition: (_, siblingData) => !isSide(siblingData) },
    },
    {
      name: 'status',
      label: 'Estado',
      type: 'ui',
      admin: { components: { Cell: '/components/BlockStatusCell#BlockStatusCell' } },
    },
  ],
  hooks: {
    beforeOperation: [
      // Payload's duplicate puts the copy last; staff want it right after the original, in the same location.
      async ({ args, operation, req }) => {
        if (operation !== 'create' || args.duplicateFromID == null) return args
        const original = await req.payload.findByID({
          collection: 'blocks',
          id: args.duplicateFromID,
          depth: 0,
          req,
        })
        const { docs } = await req.payload.find({
          collection: 'blocks',
          where: {
            location: { equals: original.location },
            _order: { greater_than: original._order },
          },
          sort: '_order',
          limit: 1,
          depth: 0,
          req,
        })
        args.data = {
          ...args.data,
          _order: generateKeyBetween(original._order ?? null, docs[0]?._order ?? null),
        }
        return args
      },
    ],
    beforeChange: [
      ({ data, originalDoc }) => {
        const block = { ...originalDoc, ...data }
        data.title = isAd(block) ? block.advertiser : block.name
        return data
      },
    ],
    afterChange: [refreshSite],
    afterDelete: [refreshSite],
  },
}
