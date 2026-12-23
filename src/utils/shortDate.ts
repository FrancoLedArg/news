const timeZone = "America/Argentina/Buenos_Aires";

// "2026-12-20": a calendar day in Argentina, which Date.parse reads as that day's midnight UTC.
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone });
const hourFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dayMonthFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone,
  day: "numeric",
  month: "short",
});

export function shortDate(
  date: Date,
  now: Date,
  { alwaysHour = false }: { alwaysHour?: boolean } = {},
) {
  const day = dayFormat.format(date);
  const today = dayFormat.format(now);
  const daysAgo = (Date.parse(today) - Date.parse(day)) / 86_400_000;
  const hour = hourFormat.format(date);
  if (daysAgo === 0) return `Hoy, ${hour}`;
  if (daysAgo === 1) return `Ayer, ${hour}`;

  const dayMonth = dayMonthFormat.format(date);
  const year = day.slice(0, 4);
  const older = year === today.slice(0, 4) ? dayMonth : `${dayMonth} ${year}`;
  return alwaysHour ? `${older}, ${hour}` : older;
}
