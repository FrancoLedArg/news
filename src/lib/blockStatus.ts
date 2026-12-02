import type { Payload } from 'payload'

import type { Block } from '@/payload-types'

export const onSite = 'En el sitio'

export const timeZone = 'America/Argentina/Buenos_Aires'
// en-CA writes YYYY-MM-DD, so days compare as strings.
export const argentinaDay = new Intl.DateTimeFormat('en-CA', { timeZone }).format
/** One day in milliseconds. Argentina has no summer time, so its days are always this long. */
export const oneDay = 86_400_000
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

/** The ads map's groups (#111), in the counters' order. Widgets have no dates, so they are only on the site or off. */
export const adGroups = {
  onSite: 'En el sitio',
  endingSoon: 'Vencen pronto',
  startingSoon: 'Empiezan pronto',
  inactive: 'Inactivas',
  ended: 'Terminadas',
} as const

export type AdState = {
  group: keyof typeof adGroups
  /** The words on the block's state strip, e.g. "Vence en 3 días". */
  label: string
  /** The strip's colour; only `bad` ("Termina hoy") needs a look today. */
  tone: 'ok' | 'warn' | 'bad' | 'info' | 'off'
}

/**
 * The state staff see for a block (#111), built on `blockStatus`'s day rule: the one rule for the menu, the start
 * screen and the ads map. A switched-off block is "Inactiva" whatever its dates; an active one past its last day is
 * a record under Terminadas; "Vence pronto" starts 7 days before the last day.
 */
export function adState(
  block: Pick<Block, 'active' | 'startDate' | 'endDate'>,
  now: Date,
): AdState {
  if (!block.active) return { group: 'inactive', label: 'Inactiva', tone: 'off' }
  const today = argentinaDay(now)
  const end = block.endDate ? argentinaDay(new Date(block.endDate)) : undefined
  if (end && end < today) {
    return {
      group: 'ended',
      label: `Terminó el ${dayMonth(new Date(block.endDate!))}`,
      tone: 'off',
    }
  }
  const status = blockStatus(block, now)
  if (status !== onSite) return { group: 'startingSoon', label: status, tone: 'info' }
  if (end === today) return { group: 'endingSoon', label: 'Termina hoy', tone: 'bad' }
  // Both are YYYY-MM-DD, read as UTC midnights.
  const left = end && (Date.parse(end) - Date.parse(today)) / oneDay
  if (left && left <= 7) {
    return {
      group: 'endingSoon',
      label: `Vence en ${left} día${left > 1 ? 's' : ''}`,
      tone: 'warn',
    }
  }
  return { group: 'onSite', label: onSite, tone: 'ok' }
}

/** Whether an active block's run ends on the Argentina day of `now`: its last day on the site ("Termina hoy"). */
export const endsToday = (block: Pick<Block, 'active' | 'endDate'>, now: Date) =>
  adState(block, now).tone === 'bad'

/** How many active blocks end today, for the red count next to Publicidad in the admin menu. */
export async function endingTodayCount(payload: Payload, now: Date) {
  const { docs } = await payload.find({
    collection: 'blocks',
    // Two days either side of now cover today's Argentina day wherever the run date's hour falls.
    where: {
      active: { equals: true },
      endDate: {
        greater_than: new Date(now.getTime() - oneDay * 2).toISOString(),
        less_than: new Date(now.getTime() + oneDay * 2).toISOString(),
      },
    },
    select: { active: true, endDate: true },
    pagination: false,
    depth: 0,
  })
  return docs.filter((block) => endsToday(block, now)).length
}

/** Ads and promos per `adState` group, and whether one ends today. Widgets never count. */
export function adCounts(
  blocks: Pick<Block, 'type' | 'active' | 'startDate' | 'endDate'>[],
  now: Date,
) {
  const counts = {
    onSite: 0,
    endingSoon: 0,
    startingSoon: 0,
    inactive: 0,
    ended: 0,
    endsToday: false,
  }
  for (const block of blocks) {
    if (block.type === 'widget') continue
    const { group, tone } = adState(block, now)
    counts[group]++
    counts.endsToday ||= tone === 'bad'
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
