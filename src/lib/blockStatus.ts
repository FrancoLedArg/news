import type { Payload } from 'payload'

import type { Block } from '@/payload-types'

export const onSite = 'En el sitio'

export const timeZone = 'America/Argentina/Buenos_Aires'
// en-CA writes YYYY-MM-DD, so days compare as strings.
export const argentinaDay = new Intl.DateTimeFormat('en-CA', { timeZone }).format
export const dayMonth = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'numeric',
  timeZone,
}).format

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

/** Whether an active block's run ends on the Argentina day of `now`: its last day on the site. */
export const endsToday = (block: Pick<Block, 'active' | 'endDate'>, now: Date) =>
  Boolean(
    block.active && block.endDate && argentinaDay(new Date(block.endDate)) === argentinaDay(now),
  )

/** How many active blocks end today, for the red count next to Publicidad in the admin menu. */
export async function endingTodayCount(payload: Payload, now: Date) {
  const { docs } = await payload.find({
    collection: 'blocks',
    // Two days either side of now cover today's Argentina day wherever the run date's hour falls.
    where: {
      active: { equals: true },
      endDate: {
        greater_than: new Date(now.getTime() - 86_400_000 * 2).toISOString(),
        less_than: new Date(now.getTime() + 86_400_000 * 2).toISOString(),
      },
    },
    select: { active: true, endDate: true },
    pagination: false,
    depth: 0,
  })
  return docs.filter((block) => endsToday(block, now)).length
}

type Run = Pick<Block, 'active' | 'startDate' | 'endDate'>

// Whole days from one YYYY-MM-DD to another.
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000

/**
 * The ads screens' states (#111). "endsSoon" starts 7 days before the last day and includes it; "ended" blocks are
 * only a record (Terminadas). A switched-off block is "inactive" whatever its dates.
 */
export function adState(block: Run, now: Date) {
  if (!block.active) return 'inactive'
  const today = argentinaDay(now)
  if (block.startDate && argentinaDay(new Date(block.startDate)) > today) return 'startsSoon'
  if (!block.endDate) return 'onSite'
  const left = daysBetween(today, argentinaDay(new Date(block.endDate)))
  return left < 0 ? 'ended' : left <= 7 ? 'endsSoon' : 'onSite'
}
export type AdState = ReturnType<typeof adState>

/** The counters' names on the ads screens. */
export const adStateLabels = {
  onSite: 'En el sitio',
  endsSoon: 'Vencen pronto',
  startsSoon: 'Empiezan pronto',
  inactive: 'Inactivas',
} as const

/** Ads and promos per state, and whether one ends today. Widgets never count. */
export function adCounts(blocks: (Run & Pick<Block, 'type'>)[], now: Date) {
  const counts = { onSite: 0, endsSoon: 0, startsSoon: 0, inactive: 0, ended: 0, endsToday: false }
  for (const block of blocks) {
    if (block.type === 'widget') continue
    counts[adState(block, now)]++
    counts.endsToday ||= endsToday(block, now)
  }
  return counts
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
export const fitsIn = (type: Block['type'], location: Block['location']) =>
  !(type === 'widget' && location === 'banner')
