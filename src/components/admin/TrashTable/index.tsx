'use client'

import { Delete02Icon, RestoreBinIcon } from '@hugeicons/core-free-icons'
import { type ReactNode, useRef, useState } from 'react'

import { Dialog } from '@/components/admin/Dialog'
import { Icon } from '@/components/admin/Icon'
import { useToast } from '@/components/admin/Toasts'
import { useRun } from '@/hooks/useRun'

import { Checkbox } from './Checkbox'

type Result = { serverError?: string; validationErrors?: unknown } | undefined

export const th = 'border-b border-line px-3 py-2.5 text-left text-[12px] font-semibold text-muted'
export const td = 'border-b border-line px-3 py-2.5 align-middle'
const barSize = 'h-[30px] px-[11px] py-0 text-[13px] font-medium'
const barButton = `inline-flex cursor-pointer items-center gap-1.5 rounded-ui border border-line bg-canvas hover:border-fg aria-disabled:cursor-wait aria-disabled:opacity-40 ${barSize}`

/** A Papelera: pick rows, then Restaurar or Eliminar para siempre (after asking; not there without `onDelete`). */
export function TrashTable<Row extends { id: number; name: string }>({
  rows,
  columns,
  noun,
  empty,
  minWidth,
  onRestore,
  onDelete,
}: {
  rows: Row[]
  /** The columns after the checkbox. */
  columns: {
    label: ReactNode
    className?: string
    cellClassName?: string
    cell: (row: Row) => ReactNode
  }[]
  /** "nota", "notas", feminine: the words around the counts. */
  noun: { one: string; many: string; feminine: boolean }
  empty: ReactNode
  minWidth: number
  onRestore: (ids: number[]) => Promise<Result>
  onDelete?: (ids: number[]) => Promise<Result>
}) {
  const toast = useToast()
  const { pending, run } = useRun()
  const [picked, setPicked] = useState<number[]>([])
  const [confirming, setConfirming] = useState(false)
  // Focus lands here once the rows it was on are gone; the same element holds the empty state.
  const rootRef = useRef<HTMLDivElement>(null)
  // Rows that left the page (restored, deleted) are no longer selected.
  const selected = picked.filter((id) => rows.some((r) => r.id === id))

  if (rows.length === 0)
    return (
      <div ref={rootRef} tabIndex={-1} className="outline-none">
        <p className="px-3 py-10 text-center text-muted">{empty}</p>
      </div>
    )

  const n = selected.length
  const all = n === rows.length
  const a = noun.feminine ? 'a' : 'o'
  const count = (word: string) =>
    n === 1
      ? `${noun.one[0].toUpperCase()}${noun.one.slice(1)} ${word}${a}`
      : `${n} ${noun.many} ${word}${a}s`
  const flip = (id: number) =>
    setPicked(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])
  const toastAndFocusTable = (message: string) => {
    toast({ message })
    rootRef.current?.focus()
  }

  return (
    <div ref={rootRef} tabIndex={-1} className="grid gap-3.5 outline-none">
      {n > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-ui border border-line bg-nav px-3 py-2">
          <b aria-live="polite" className="me-2 font-semibold">
            {n} {n === 1 ? `seleccionad${a}` : `seleccionad${a}s`}
          </b>
          <button
            type="button"
            aria-disabled={pending}
            className={barButton}
            onClick={() => {
              if (!pending)
                run(
                  () => onRestore(selected),
                  () => toastAndFocusTable(count('restaurad')),
                )
            }}
          >
            <Icon icon={RestoreBinIcon} size={15} />
            Restaurar
          </button>
          {onDelete && (
            <button
              type="button"
              aria-disabled={pending}
              className={`btn-danger ${barSize}`}
              onClick={() => {
                if (!pending) setConfirming(true)
              }}
            >
              <Icon icon={Delete02Icon} size={15} />
              Eliminar para siempre
            </button>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse" style={{ minWidth }}>
          <thead>
            <tr>
              <th className={`${th} w-9 pe-0`}>
                <Checkbox
                  checked={all}
                  mixed={n > 0 && !all}
                  onChange={() => setPicked(all ? [] : rows.map((r) => r.id))}
                  label={`Seleccionar tod${a}s`}
                />
              </th>
              {columns.map((column, i) => (
                <th key={i} className={`${th} ${column.className ?? ''}`}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                aria-selected={selected.includes(row.id)}
                className="hover:bg-nav aria-selected:bg-nav"
              >
                <td className={`${td} pe-0`}>
                  <Checkbox
                    checked={selected.includes(row.id)}
                    onChange={() => flip(row.id)}
                    label={`Seleccionar «${row.name}»`}
                  />
                </td>
                {columns.map((column, i) => (
                  <td key={i} className={`${td} ${column.cellClassName ?? ''}`}>
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`¿Eliminar ${n} ${n === 1 ? noun.one : noun.many} para siempre?`}
        description="No se puede deshacer."
        alert
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                setConfirming(false)
                if (onDelete)
                  run(
                    () => onDelete(selected),
                    () => toastAndFocusTable(`${count('eliminad')} para siempre`),
                  )
              }}
            >
              Eliminar para siempre
            </button>
          </>
        }
      />
    </div>
  )
}
