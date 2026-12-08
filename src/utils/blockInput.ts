import * as z from 'zod'

/** The tallest a side ad can be, in slots (the #111 board's + / −). */
export const maxSlots = 3

const day = z.union([z.literal(''), z.iso.date('Escriba una fecha válida.')])
const id = z.number().int().positive()

// A full web address, or a page of our own site ("/publicidad").
const isLink = (link: string) => {
  if (/^\/(?!\/)/.test(link)) return true
  try {
    return ['http:', 'https:'].includes(new URL(link).protocol)
  } catch {
    return false
  }
}

/**
 * The ad panel's fields (#111, #180), checked in the browser and again by `saveBlock` in src/utils/db/blocks.ts. No
 * `id` = a new block, last in `location`. `name` is the advertiser for an ad and the team's name for a promo.
 */
export const blockFormSchema = z
  .object({
    id: id.optional(),
    location: z.enum(['banner', 'side']),
    type: z.enum(['ad', 'promo', 'widget']),
    name: z.string().trim().max(120, 'Use 120 letras como máximo.').default(''),
    widget: z.enum(['weather', 'dollar', 'mostRead']).nullable().default(null),
    link: z.string().trim().max(500, 'La dirección es demasiado larga.').default(''),
    startDate: day.default(''),
    endDate: day.default(''),
    slots: z.number().int().min(1).max(maxSlots).default(1),
    imageId: id.nullable().default(null),
    phoneImageId: id.nullable().default(null),
  })
  .superRefine((block, ctx) => {
    const fail = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message })
    if (block.type === 'widget') {
      if (block.location === 'banner') fail('type', 'Un widget va solo en la columna lateral.')
      if (!block.widget) fail('widget', 'Elija qué widget mostrar.')
      return
    }
    if (!block.name) fail('name', block.type === 'ad' ? 'Falta el anunciante.' : 'Falta el nombre.')
    if (!block.imageId) fail('imageId', 'Falta la imagen.')
    if (block.link && !isLink(block.link))
      fail('link', 'Escriba una dirección completa, que empiece con https://')
    if (block.type === 'ad') {
      if (!block.startDate) fail('startDate', 'Falta la fecha de inicio.')
      if (!block.endDate) fail('endDate', 'Falta la fecha de fin.')
    }
    if (block.startDate && block.endDate && block.endDate < block.startDate)
      fail('endDate', 'La fecha de fin no puede ser anterior a la de inicio.')
  })

export type BlockFormInput = z.input<typeof blockFormSchema>

/** What staff call each widget. */
export const widgetNames = { weather: 'Clima', dollar: 'Dólar', mostRead: 'Más leídas' } as const
