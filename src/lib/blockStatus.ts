import type { Payload } from 'payload'

import type { Block } from '@/payload-types'

export const onSite = 'En el sitio'

const timeZone = 'America/Argentina/Buenos_Aires'
// en-CA writes YYYY-MM-DD, so days compare as strings.
export const argentinaDay = new Intl.DateTimeFormat('en-CA', { timeZone }).format
const dayMonth = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'numeric', timeZone })
  .format

/**
 * The one rule for whether a block is on the site at a moment (ADR 0013): active, and that moment's Argentina day
 * within its run dates, if it has them. Anything else returns the reason staff see: "Inactiva", "Vencida" or
 * "Empieza el 24/11".
 */
export function blockStatus(block: Pick<Block, 'active' | 'startDate' | 'endDate'>, now: Date) {
  if (!block.active) return 'Inactiva'
  const today = argentinaDay(now)
  if (block.startDate && argentinaDay(new Date(block.startDate)) > today) {
    return `Empieza el ${dayMonth(new Date(block.startDate))}`
  }
  if (block.endDate && argentinaDay(new Date(block.endDate)) < today) return 'Vencida'
  return onSite
}

/** The blocks readers see in a location at a moment, in staff's order. */
export async function blocksOnSite(payload: Payload, location: Block['location'], now: Date) {
  const { docs } = await payload.find({
    collection: 'blocks',
    where: { location: { equals: location }, active: { equals: true } },
    sort: '_order',
    pagination: false,
    depth: 1,
  })
  return docs.filter((block) => blockStatus(block, now) === onSite)
}

/** The banner holds only ads and promos; a widget goes only in the side column. */
export const fitsIn = (type: string | null | undefined, location: string | null | undefined) =>
  !(type === 'widget' && location === 'banner')
