/**
 * Rows with a % and a thin bar (#104, #112): sources, places, networks. `change` is points up or down against the
 * period before; `other` rows ("Otras provincias", "Otros") are quieter.
 */
export function ShareBars({
  rows,
}: {
  rows: { label: string; percent: number; change?: number | null; other?: boolean }[]
}) {
  return (
    <ul className="grid gap-[13px]">
      {rows.map((r) => (
        <li key={r.label} className="grid gap-1.5">
          <span className="flex justify-between gap-2.5 text-[13.5px]">
            <span className={r.other || r.label === 'Otros' ? 'text-muted' : undefined}>
              {r.label}
            </span>
            <b className="font-semibold tabular-nums">
              {r.percent} %
              {r.change != null && (
                <small className="ml-1.5 font-normal text-muted">
                  {r.change > 0 ? `+${r.change}` : r.change === 0 ? '=' : r.change}
                </small>
              )}
            </b>
          </span>
          <span className="block h-1.5 overflow-hidden rounded-[3px] bg-grid">
            <i
              className="block h-full rounded-[3px] bg-fg opacity-80"
              style={{ width: `${r.percent}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  )
}
