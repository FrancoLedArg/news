/**
 * Argentina time, the newspaper's clock. Days are Argentina `YYYY-MM-DD` strings, which compare as strings. Argentina
 * has no summer time, so its days are always UTC−3 and always one `oneDay` long.
 */

export const timeZone = 'America/Argentina/Buenos_Aires'
// en-CA writes YYYY-MM-DD.
export const argentinaDay = new Intl.DateTimeFormat('en-CA', { timeZone }).format
/** One day in milliseconds. */
export const oneDay = 86_400_000

/** The first moment of an Argentina day. */
export const dayStart = (day: string) => new Date(`${day}T00:00:00-03:00`)
/** Noon of an Argentina day, so it never slips to its neighbour in any formatter. */
export const noon = (day: string) => new Date(`${day}T12:00:00-03:00`)

// Plain day arithmetic, on UTC midnights.
const utc = (day: string) => new Date(`${day}T00:00:00Z`)
export const addDays = (day: string, n: number) =>
  new Date(utc(day).getTime() + n * oneDay).toISOString().slice(0, 10)
export const daysBetween = (a: string, b: string) =>
  Math.round((utc(b).getTime() - utc(a).getTime()) / oneDay)

/** "24/11" for a moment, in Argentina time. */
export const dayMonth = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'numeric',
  timeZone,
}).format
/** "24/11" for an Argentina day string. */
export const dayAndMonth = (day: string) => dayMonth(noon(day))
