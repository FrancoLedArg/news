import { argentinaDay, oneDay, timeZone } from '@/utils/argentinaTime'

// Fixed, so the server and every browser write the same words (ICU data differs between them).
const weekdays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const time = new Intl.DateTimeFormat('es-AR', {
  timeZone,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
}).format

/**
 * A date and time in the post list (#105 board), Argentina time: "Hoy 08:40", "Ayer 18:20", "Mié 25/11 19:40",
 * and "25/11/2025 19:40" from an earlier year.
 */
export function listDate(date: Date, now: Date) {
  const day = argentinaDay(date)
  const today = argentinaDay(now)
  const [year, month, dayOfMonth] = day.split('-')
  const label =
    day === today
      ? 'Hoy'
      : day === argentinaDay(new Date(now.getTime() - oneDay))
        ? 'Ayer'
        : year === today.slice(0, 4)
          ? `${weekdays[new Date(`${day}T12:00:00Z`).getUTCDay()]} ${dayOfMonth}/${month}`
          : `${dayOfMonth}/${month}/${year}`
  return `${label} ${time(date)}`
}
