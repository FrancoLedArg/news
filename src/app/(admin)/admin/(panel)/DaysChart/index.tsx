import { dayAndMonth } from '@/utils/argentinaTime'
import { dayWeekday, number } from '@/utils/stats'

/**
 * Visits per day for the last 14 days, as in the #104 board: full days solid over a soft area, today an open dot on
 * a dashed segment because it is still counting. Hovering, focusing or tapping a day shows a guide and its visits.
 */
export function DaysChart({ days }: { days: { day: string; count: number }[] }) {
  const [W, H, T, B] = [640, 190, 10, 34]
  const step = W / days.length
  const top = Math.max(1, ...days.map((d) => d.count)) * 1.1
  const x = (i: number) => step * i + step / 2
  const y = (v: number) => T + (1 - v / top) * (H - T - B)
  const n = days.length - 1
  const full = days.slice(0, n)
  const line = full.map((d, i) => `${i ? 'L' : 'M'}${x(i)} ${y(d.count)}`).join(' ')
  const [tw, th] = [120, 40]

  return (
    <svg
      aria-label="Visitas por día, últimas dos semanas"
      role="img"
      viewBox={`0 0 ${W} ${H}`}
      // On a phone the chart is about half size: bigger day labels, and the tip may spill past it.
      className="block h-auto w-full overflow-visible text-[11px] tabular-nums [&_text]:fill-muted max-md:text-[15px]"
    >
      <line className="stroke-grid" x1={0} x2={W} y1={y(0)} y2={y(0)} />
      <path
        className="fill-fg opacity-[0.07]"
        d={`${line} L${x(n - 1)} ${y(0)} L${x(0)} ${y(0)} Z`}
      />
      <path className="fill-none stroke-fg" strokeLinejoin="round" strokeWidth={2} d={line} />
      {full.map((d, i) => (
        <circle key={d.day} className="fill-fg" cx={x(i)} cy={y(d.count)} r={2.5} />
      ))}
      <line
        className="stroke-fg"
        strokeDasharray="3 3"
        strokeWidth={1.5}
        x1={x(n - 1)}
        x2={x(n)}
        y1={y(full[n - 1].count)}
        y2={y(days[n].count)}
      />
      <circle
        className="fill-canvas stroke-fg"
        strokeWidth={2}
        cx={x(n)}
        cy={y(days[n].count)}
        r={4}
      />
      {days.map((d, i) => (
        <text
          key={d.day}
          textAnchor="middle"
          x={x(i)}
          className={i === n ? 'font-semibold [fill:var(--fg)]!' : undefined}
        >
          <tspan x={x(i)} y={H - 18}>
            {i === n ? 'Hoy' : dayWeekday(d.day)[0]}
          </tspan>
          <tspan x={x(i)} y={H - 4}>
            {+d.day.slice(8)}
          </tspan>
        </text>
      ))}
      {days.map((d, i) => {
        const [cx, cy] = [x(i), y(d.count)]
        const tx = Math.min(Math.max(cx - tw / 2, 0), W - tw)
        const ty = cy - th - 12 < 0 ? cy + 12 : cy - th - 12 // below the point when there's no room above
        const when = i === n ? 'Hoy, hasta ahora' : `${dayWeekday(d.day)} ${dayAndMonth(d.day)}`
        return (
          <g
            key={d.day}
            aria-label={`${when}: ${number(d.count)} visitas`}
            role="img"
            tabIndex={0}
            className="group outline-none"
          >
            <rect fill="transparent" height={H - T - B} width={step} x={cx - step / 2} y={T} />
            <line
              className="stroke-muted opacity-0 group-hover:opacity-100 group-focus:opacity-100"
              strokeDasharray="2 3"
              x1={cx}
              x2={cx}
              y1={T}
              y2={H - B}
            />
            <circle
              className="fill-fg opacity-0 group-hover:opacity-100 group-focus:opacity-100"
              cx={cx}
              cy={cy}
              r={5}
            />
            <g
              className="pointer-events-none opacity-0 transform-fill group-hover:opacity-100 group-focus:opacity-100 max-md:scale-200 [&_text]:fill-primary-fg!"
              // On a phone the tip grows from the point's side, so it stays near the point.
              style={{ transformOrigin: `${((cx - tx) / tw) * 100}% ${ty > cy ? '0%' : '100%'}` }}
            >
              <rect className="fill-primary" height={th} rx={6} width={tw} x={tx} y={ty} />
              <text className="text-[11px] opacity-75" x={tx + 10} y={ty + 16}>
                {when}
              </text>
              <text className="text-[13px] font-semibold" x={tx + 10} y={ty + 32}>
                {number(d.count)} visitas
              </text>
            </g>
          </g>
        )
      })}
    </svg>
  )
}
