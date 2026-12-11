import { argentinaDay } from '@/utils/argentinaTime'
import { runDays } from '@/utils/blockStatus'

import { type AdBlock, toneClasses } from '../../../adBlock'

const barTones = {
  ok: 'bg-ok-line',
  warn: 'bg-warn',
  bad: 'bg-hot-line',
  info: 'bg-info-line',
  off: 'bg-ghost',
}

/** The state pill, how far along the run is, and Desactivar / Activar (saves at once). */
export function StateBox({
  block,
  onToggle,
  pending,
}: {
  block: AdBlock
  onToggle: () => void
  pending: boolean
}) {
  const { startDate: start, endDate: end, state } = block
  const today = argentinaDay(new Date())
  const total = start && end ? runDays(start, end) : 0
  const done = total && Math.min(total, Math.max(0, runDays(start, today)))
  const progress = !total
    ? null
    : state.group === 'ended'
      ? `Duró ${total} días`
      : done
        ? `Día ${done} de ${total}`
        : `Empieza en ${runDays(today, start) - 1} días`
  return (
    <div className="grid gap-2 rounded-[6px] border border-line p-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <span
          className={`inline-flex h-[22px] items-center rounded-full px-[9px] text-[12px] font-medium whitespace-nowrap ${toneClasses[state.tone]}`}
        >
          {state.label}
        </span>
        {progress && <span className="text-[13px] text-muted">{progress}</span>}
        <button
          type="button"
          onClick={() => {
            if (!pending) onToggle()
          }}
          aria-disabled={pending}
          className="btn-ghost ms-auto px-2.5 py-1 text-[13px]"
        >
          {block.active ? 'Desactivar' : 'Activar'}
        </button>
      </div>
      {total > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-chip">
          <i
            className={`block h-full rounded-full ${barTones[state.tone]}`}
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
      )}
    </div>
  )
}
