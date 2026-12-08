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
// Noon, so an Argentina day string never slips to its neighbour.
const dayMonthOf = (day: string) => dayMonth(new Date(`${day}T12:00:00-03:00`))

/** What the rules read from a block. Run dates are Argentina days, `YYYY-MM-DD` (the `blocks` table's `date`s). */
type Run = { active: boolean; startDate?: string | null; endDate?: string | null }

/**
 * The one rule for whether a block is on the site at a moment (ADR 0013): active, and that moment's Argentina day
 * within its run dates, if it has them. Anything else returns the reason staff see: "Inactiva", "Vencida" or
 * "Empieza el 24/11".
 */
export function blockStatus(block: Run, now: Date) {
  if (!block.active) return 'Inactiva'
  const today = argentinaDay(now)
  if (block.startDate && block.startDate > today) return `Empieza el ${dayMonthOf(block.startDate)}`
  if (block.endDate && block.endDate < today) return 'Vencida'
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
export function adState(block: Run, now: Date): AdState {
  if (!block.active) return { group: 'inactive', label: 'Inactiva', tone: 'off' }
  const today = argentinaDay(now)
  const end = block.endDate ?? undefined
  if (end && end < today) {
    return { group: 'ended', label: `Terminó el ${dayMonthOf(end)}`, tone: 'off' }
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
export const endsToday = (block: Run, now: Date) => adState(block, now).tone === 'bad'

/** Ads and promos per `adState` group, and how many end today (the menu's red count). Widgets never count. */
export function adCounts(blocks: (Run & { type: 'ad' | 'promo' | 'widget' })[], now: Date) {
  const counts = {
    onSite: 0,
    endingSoon: 0,
    startingSoon: 0,
    inactive: 0,
    ended: 0,
    endsToday: 0,
  }
  for (const block of blocks) {
    if (block.type === 'widget') continue
    const { group, tone } = adState(block, now)
    counts[group]++
    if (tone === 'bad') counts.endsToday++
  }
  return counts
}

/** How many days a run lasts, both ends included ("Dura 61 días"). Both are YYYY-MM-DD, read as UTC midnights. */
export const runDays = (start: string, end: string) =>
  (Date.parse(end) - Date.parse(start)) / oneDay + 1

/** The banner holds only ads and promos; a widget goes only in the side column. */
export const fitsIn = (type: 'ad' | 'promo' | 'widget', location: 'banner' | 'side') =>
  !(type === 'widget' && location === 'banner')
