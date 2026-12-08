'use client'

import { HugeiconsIcon } from '@hugeicons/react'
import { Delete02Icon, RestoreBinIcon } from '@hugeicons/core-free-icons'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { deleteBlocksAction, restoreBlocksAction } from '@/actions/blocks'
import { Checkbox } from '@/components/admin/Checkbox'
import { Dialog } from '@/components/admin/Dialog'
import { useToast } from '@/components/admin/Toasts'

import { type Place, placeNames, typeNames } from '../adBlock'

type Row = {
  id: number
  name: string
  type: keyof typeof typeNames
  location: Place
  deleted: string
}

const failed = 'No se pudo guardar. Intente de nuevo.'
const blocks = (n: number) => (n === 1 ? 'bloque' : 'bloques')
const th = 'border-b border-line px-3 py-2.5 text-left text-[12px] font-semibold text-muted'
const td = 'border-b border-line px-3 py-2.5 align-middle'
const barButton =
  'inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-ui border border-line bg-canvas px-[11px] text-[13px] font-medium hover:border-fg disabled:cursor-wait disabled:opacity-40'

const icon = (i: typeof Delete02Icon) => (
  <HugeiconsIcon icon={i} size={15} strokeWidth={1.8} aria-hidden="true" />
)

/**
 * The blocks' Papelera (#170): the Notas Papelera's table (data-table-1, with data-table-2's checkboxes and action
 * bar). Restaurar brings a block back as Inactiva, last in its place; Eliminar para siempre asks first.
 */
export function TrashTable({ rows }: { rows: Row[] }) {
  const router = useRouter()
  const toast = useToast()
  const [pending, startTransition] = useTransition()
  const [picked, setPicked] = useState<number[]>([])
  const [confirming, setConfirming] = useState(false)
  const selected = picked.filter((id) => rows.some((r) => r.id === id))

  const run = (
    work: () => Promise<{ serverError?: string; validationErrors?: unknown } | undefined>,
    message: string,
  ) =>
    startTransition(async () => {
      const result = await work()
      if (!result || result.serverError || result.validationErrors)
        toast({ message: failed, tone: 'error' })
      else {
        toast({ message })
        router.refresh()
      }
    })

  if (rows.length === 0)
    return <p className="px-3 py-10 text-center text-muted">La Papelera está vacía.</p>

  const n = selected.length
  const all = n === rows.length
  const flip = (id: number) =>
    setPicked(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])

  return (
    <div className="grid gap-3.5">
      {n > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-ui border border-line bg-nav px-3 py-2">
          <b aria-live="polite" className="me-2 font-semibold">
            {n} {n === 1 ? 'seleccionado' : 'seleccionados'}
          </b>
          <button
            type="button"
            disabled={pending}
            className={barButton}
            onClick={() =>
              run(
                () => restoreBlocksAction({ ids: selected }),
                n === 1 ? 'Bloque restaurado' : `${n} bloques restaurados`,
              )
            }
          >
            {icon(RestoreBinIcon)}
            Restaurar
          </button>
          <button
            type="button"
            disabled={pending}
            className={`${barButton} text-hot-fg`}
            onClick={() => setConfirming(true)}
          >
            {icon(Delete02Icon)}
            Eliminar para siempre
          </button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse">
          <thead>
            <tr>
              <th className={`${th} w-9 pe-0`}>
                <Checkbox
                  checked={all}
                  mixed={n > 0 && !all}
                  onChange={() => setPicked(all ? [] : rows.map((r) => r.id))}
                  label="Seleccionar todos"
                />
              </th>
              <th className={th}>Nombre</th>
              <th className={`${th} w-[170px]`}>Tipo</th>
              <th className={`${th} w-[160px]`}>Lugar</th>
              <th className={`${th} w-[150px]`}>Eliminado</th>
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
                <td className={`${td} font-medium`}>{row.name}</td>
                <td className={td}>{typeNames[row.type]}</td>
                <td className={td}>{placeNames[row.location]}</td>
                <td className={`${td} whitespace-nowrap tabular-nums`}>{row.deleted}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`¿Eliminar ${n} ${blocks(n)} para siempre?`}
        description="No se puede deshacer."
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn border-hot-fg bg-hot-fg text-canvas"
              onClick={() => {
                setConfirming(false)
                run(
                  () => deleteBlocksAction({ ids: selected }),
                  n === 1
                    ? 'Bloque eliminado para siempre'
                    : `${n} bloques eliminados para siempre`,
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
