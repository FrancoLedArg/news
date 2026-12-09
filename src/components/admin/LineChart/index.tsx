import { number } from '@/utils/stats'

type Point = { count: number; tip: string; partial?: boolean }

/**
 * Visits as a line (#112), with no chart library: full days solid over a soft area, a day still counting as an open
 * dot on a dashed segment, the period before as a grey dashed line. Hovering or focusing a slot shows its numbers.
 */
export function LineChart({
  points,
  ghost = [],
  axis,
  label,
  height = 240,
}: {
  points: Point[]
  ghost?: Point[]
  /** One label per slot ('' for none); also sets how many slots there are. */
  axis: string[]
  label: string
  height?: number
}) {
  const W = 1080
  const [L, T, B, R] = [46, 12, 34, 8]
  const step = (W - L - R) / Math.max(axis.length, 1)
  const max = Math.max(1, ...points.map((p) => p.count), ...ghost.map((p) => p.count))
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(max)))
  const top = Math.ceil((max * 1.08) / unit) * unit
  const x = (i: number) => L + step * i + step / 2
  const y = (v: number) => T + (1 - v / top) * (height - T - B)
  const path = (ps: Point[]) =>
    ps.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.count).toFixed(1)}`).join(' ')
  const solid = points.filter((p) => !p.partial)
  const k = solid.length
  const last = points[points.length - 1]
  const tipW = 190
  const tipH = ghost.length ? 56 : 40

  return (
    <svg
      aria-label={label}
      role="img"
      viewBox={`0 0 ${W} ${height}`}
      className="block h-auto w-full text-[11px] tabular-nums [&_text]:fill-muted"
    >
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line className="stroke-grid" x1={L} x2={W - R} y1={y(top * f)} y2={y(top * f)} />
          <text textAnchor="end" x={L - 8} y={y(top * f) + 4}>
            {number(top * f)}
          </text>
        </g>
      ))}
      {ghost.length > 0 && (
        <path
          className="fill-none stroke-ghost"
          strokeDasharray="4 3"
          strokeWidth={1.5}
          d={path(ghost)}
        />
      )}
      {k > 1 && (
        <path
          className="fill-fg opacity-[0.07]"
          d={`${path(solid)} L${x(k - 1)} ${y(0)} L${x(0)} ${y(0)} Z`}
        />
      )}
      <path
        className="fill-none stroke-fg"
        strokeLinejoin="round"
        strokeWidth={2}
        d={path(solid)}
      />
      {last?.partial && (
        <>
          {k > 0 && (
            <line
              className="stroke-fg"
              strokeDasharray="3 3"
              strokeWidth={1.5}
              x1={x(k - 1)}
              x2={x(k)}
              y1={y(solid[k - 1].count)}
              y2={y(last.count)}
            />
          )}
          <circle
            className="fill-canvas stroke-fg"
            strokeWidth={2}
            cx={x(k)}
            cy={y(last.count)}
            r={4}
          />
        </>
      )}
      {axis.map((text, i) => (
        <text key={i} textAnchor="middle" x={x(i)} y={height - 12}>
          {text}
        </text>
      ))}
      {points.map((p, i) => {
        const tx = Math.min(Math.max(x(i) - tipW / 2, L), W - R - tipW)
        const ty = y(p.count) - tipH - 12 < 0 ? y(p.count) + 12 : y(p.count) - tipH - 12
        const g = ghost[i]
        return (
          <g
            key={i}
            aria-label={`${p.tip}: ${number(p.count)} visitas`}
            role="img"
            tabIndex={0}
            className="group outline-none"
          >
            <rect
              fill="transparent"
              height={height - T - B}
              width={step}
              x={x(i) - step / 2}
              y={T}
            />
            <line
              className="stroke-muted opacity-0 group-hover:opacity-100 group-focus:opacity-100"
              strokeDasharray="2 3"
              x1={x(i)}
              x2={x(i)}
              y1={T}
              y2={height - B}
            />
            <g className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus:opacity-100 [&_text]:fill-primary-fg!">
              <rect className="fill-primary" height={tipH} rx={6} width={tipW} x={tx} y={ty} />
              <text x={tx + 10} y={ty + 16}>
                {p.tip}
              </text>
              <text className="text-[13px] font-semibold" x={tx + 10} y={ty + 32}>
                {number(p.count)} visitas
              </text>
              {g && (
                <text className="opacity-70" x={tx + 10} y={ty + 48}>
                  {g.tip}: {number(g.count)}
                </text>
              )}
            </g>
          </g>
        )
      })}
    </svg>
  )
}
