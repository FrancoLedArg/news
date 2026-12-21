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

export function shortDate(date: Date, now: Date) {
  const day = dayFormat.format(date);
  const today = dayFormat.format(now);
  const daysAgo = (Date.parse(today) - Date.parse(day)) / 86_400_000;
  if (daysAgo === 0) return `Hoy, ${hourFormat.format(date)}`;
  if (daysAgo === 1) return `Ayer, ${hourFormat.format(date)}`;

  const dayMonth = dayMonthFormat.format(date);
  const year = day.slice(0, 4);
  return year === today.slice(0, 4) ? dayMonth : `${dayMonth} ${year}`;
}
