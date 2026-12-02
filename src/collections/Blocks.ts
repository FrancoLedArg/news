import type { CollectionConfig, SelectFieldValidation, Validate } from 'payload'
import { generateKeyBetween, select } from 'payload/shared'

import { moveBlock } from '../lib/adsMap'
import { argentinaDay, fitsIn } from '../lib/blockStatus'
import { refreshSite } from '../lib/refreshSite'
import type { Block } from '../payload-types'

const isAd = (data: Partial<{ type: unknown }> | undefined) => data?.type === 'ad'
const isPromo = (data: Partial<{ type: unknown }> | undefined) => data?.type === 'promo'
const isWidget = (data: Partial<{ type: unknown }> | undefined) => data?.type === 'widget'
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
  (types: string[], message: string): Validate<unknown> =>
  (value, { siblingData }) =>
    !types.includes((siblingData as { type?: string }).type!) || Boolean(value) || message

const widgetNames = { weather: 'Clima', dollar: 'Dólar' } as const

// Links end up on the public pages; only web addresses, never javascript: or similar.
const webAddress: Validate<string | null | undefined> = (value) => {
  if (!value) return true
  try {
    if (['http:', 'https:'].includes(new URL(value).protocol)) return true
  } catch {}
  return 'Escriba una dirección completa, que empiece con https://'
}

// The ads map saves through the Local API, which skips access; a form saved from an older copy can't move a block.
const onlyTheMap = () => false

const dayPicker = { date: { pickerAppearance: 'dayOnly', displayFormat: 'dd/MM/yyyy' } } as const

export const Blocks: CollectionConfig = {
  slug: 'blocks',
  labels: { singular: 'Bloque', plural: 'Bloques' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'type', 'location', 'status'] },
  // The list shows the banner, then the side column, each in the site's order.
  defaultSort: ['location', '_order'],
  // Eliminar sends a block to the Papelera (#111). That is an update, so afterChange refreshes the site.
  trash: true,
  endpoints: [
    {
      path: '/move',
      method: 'post',
      handler: async (req) => {
        if (!req.user) {
          const message = 'Su sesión terminó. Vuelva a entrar para guardar los cambios.'
          return Response.json({ errors: [{ message }] }, { status: 401 })
        }
        await moveBlock(req, await req.json?.())
        return Response.json({ ok: true })
      },
    },
  ],
  fields: [
    // The order the site shows blocks in: fractional keys shared by both locations, read per location. Set only on
    // the ads map, so not Payload's `orderable`, whose list drag would set it too.
    {
      name: '_order',
      type: 'text',
      index: true,
      admin: { disabled: true },
      access: { update: onlyTheMap },
    },
    // #111's layout C: the state box, the block drawn in its place, then the fields.
    {
      name: 'state',
      type: 'ui',
      admin: { components: { Field: '/components/admin/BlockForm#BlockState' } },
    },
    {
      name: 'place',
      type: 'ui',
      admin: { components: { Field: '/components/BlockPlace#BlockPlace' } },
    },
    {
      name: 'image',
      label: 'Imagen',
      type: 'upload',
      relationTo: 'images',
      admin: { condition: (_, siblingData) => !isWidget(siblingData) },
      validate: requiredFor(['ad', 'promo'], 'Elija una imagen.'),
    },
    {
      name: 'type',
      label: 'Tipo',
      type: 'select',
      required: true,
      defaultValue: 'ad',
      admin: { isClearable: false },
      options: [
        { label: 'Publicidad', value: 'ad' },
        { label: 'Promoción propia', value: 'promo' },
        { label: 'Widget', value: 'widget' },
      ],
      // "+ Agregar" asks for the kind first; an ad and a promo can swap, a widget stays a widget.
      filterOptions: ({ options, siblingData }) =>
        options.filter(
          (o) => ((typeof o === 'string' ? o : o.value) === 'widget') === isWidget(siblingData),
        ),
    },
    {
      name: 'advertiser',
      label: 'Anunciante',
      type: 'text',
      admin: { condition: (_, siblingData) => isAd(siblingData) },
      validate: requiredFor(['ad'], 'Escriba el nombre del anunciante.'),
    },
    {
      name: 'name',
      label: 'Nombre (solo lo ve el equipo)',
      type: 'text',
      admin: { condition: (_, siblingData) => isPromo(siblingData) },
      validate: requiredFor(['promo'], 'Escriba un nombre para la promoción.'),
    },
    {
      name: 'widget',
      label: 'Widget',
      type: 'select',
      options: [
        { label: widgetNames.weather, value: 'weather' },
        { label: widgetNames.dollar, value: 'dollar' },
      ],
      admin: {
        condition: (_, siblingData) => isWidget(siblingData),
        description: 'Un widget siempre ocupa 1 espacio y no tiene fechas.',
      },
      validate: requiredFor(['widget'], 'Elija qué widget mostrar.'),
    },
    // What the admin list shows: the advertiser for an ad, the name for a promo, the kind of a widget.
    { name: 'title', type: 'text', admin: { hidden: true } },
    {
      name: 'link',
      label: 'Enlace',
      type: 'text',
      admin: { condition: (_, siblingData) => !isWidget(siblingData), placeholder: 'https://' },
      validate: webAddress,
    },
    {
      type: 'row',
      admin: { condition: (_, siblingData) => !isWidget(siblingData) },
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
      name: 'duration',
      type: 'ui',
      admin: {
        condition: (_, siblingData) => !isWidget(siblingData),
        components: { Field: '/components/admin/BlockForm#BlockDuration' },
      },
    },
    {
      name: 'phoneImage',
      label: 'Imagen para celulares (opcional)',
      type: 'upload',
      relationTo: 'images',
      admin: { condition: (_, siblingData) => !isSide(siblingData) && !isWidget(siblingData) },
    },
    {
      name: 'remove',
      type: 'ui',
      admin: { components: { Field: '/components/admin/BlockForm#BlockRemove' } },
    },
    // Switched by "Desactivar / Activar" in the state box, which saves at once.
    {
      name: 'active',
      label: 'Activa',
      type: 'checkbox',
      defaultValue: true,
      admin: { hidden: true },
      // A copy starts hidden, so staff can change it before readers see it.
      hooks: { beforeDuplicate: [() => false] },
    },
    {
      name: 'location',
      label: 'Ubicación',
      type: 'select',
      required: true,
      // The map's "+ Agregar" opens the form with the place (or ?location=); only the map moves a block.
      defaultValue: ({ req }) => (req?.query?.location === 'banner' ? 'banner' : 'side'),
      admin: { hidden: true },
      access: { update: onlyTheMap },
      options: [
        { label: 'Banner', value: 'banner' },
        { label: 'Columna lateral', value: 'side' },
      ],
      validate: ((value, args) =>
        fitsIn((args.siblingData as Block).type, value as Block['location'])
          ? select(value, args)
          : 'Un widget va solo en la columna lateral.') satisfies SelectFieldValidation,
    },
    // Set with + / − on the block drawn in its place; a widget is always one slot.
    {
      name: 'slots',
      label: 'Alto (en espacios)',
      type: 'number',
      required: true,
      defaultValue: 1,
      min: 1,
      admin: { hidden: true, condition: (_, data) => isSide(data) && !isWidget(data) },
      validate: (value: number | null | undefined) =>
        (Number.isInteger(value) && value! >= 1) || 'El alto es un número entero, de 1 o más.',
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
          // A key in the Papelera counts too, so a restored block never shares one.
          trash: true,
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
      async ({ data, operation, originalDoc, req }) => {
        const block = { ...originalDoc, ...data }
        if (isWidget(block)) {
          data.title = widgetNames[block.widget as keyof typeof widgetNames]
          data.slots = 1
        } else data.title = isAd(block) ? block.advertiser : block.name
        // A new block goes at the end of its location.
        if (operation === 'create' && !data._order) {
          const { docs } = await req.payload.find({
            collection: 'blocks',
            where: { _order: { exists: true } },
            sort: '-_order',
            limit: 1,
            trash: true,
            depth: 0,
            req,
          })
          data._order = generateKeyBetween(docs[0]?._order ?? null, null)
        }
        return data
      },
    ],
    afterChange: [refreshSite],
    afterDelete: [refreshSite],
  },
}
