const argentinaDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Argentina/Buenos_Aires',
}).format

/** A run date `offsetDays` from today in Argentina, stored the way the admin's day picker does (12:00 UTC). */
export const runDate = (offsetDays: number) =>
  `${argentinaDay(new Date(Date.now() + offsetDays * 86_400_000))}T12:00:00.000Z`
