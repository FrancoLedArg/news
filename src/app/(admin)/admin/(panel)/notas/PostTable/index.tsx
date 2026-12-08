'use client'

import { HugeiconsIcon } from '@hugeicons/react'
import {
  Delete02Icon,
  Image01Icon,
  LinkSquare02Icon,
  MinusSignIcon,
  RestoreBinIcon,
  Tick02Icon,
} from '@hugeicons/core-free-icons'
import { type ReactNode, useEffect, useRef, useState, useTransition } from 'react'

import { deletePostsFromTrash, restorePostsFromTrash, sendPostToTrash } from '@/actions/postTrash'
import { AdminLink } from '@/components/admin/AdminLink'
import { Dialog } from '@/components/admin/Dialog'
import { useToast } from '@/components/admin/Toasts'

export type Row = {
  id: number
  title: string | null
  state: 'borrador' | 'pendiente' | 'publicada'
  category: string | null
  /** The cover's address, or null. */
  cover: string | null
  /** "Hoy 08:40"; null when never published. */
  published: string | null
  /** When it went to the Papelera. */
  deleted: string | null
  /** The post on the site, only while it is live. */
  siteUrl: string | null
}

const failed = 'No se pudo guardar. Intente de nuevo.'
const notes = (n: number) => (n === 1 ? 'nota' : 'notas')

// Same shape for all three, tinted grey, amber and green (#105).
const pills = {
  borrador: ['Borrador', 'bg-chip text-fg'],
  pendiente: ['Pendiente', 'bg-warn text-warn-fg'],
  publicada: ['Publicada', 'bg-ok text-ok-fg'],
} as const

const th = 'border-b border-line px-3 py-2.5 text-left text-[12px] font-semibold text-muted'
const td = 'border-b border-line px-3 py-2.5 align-middle'
const iconButton =
  'inline-grid size-8 cursor-pointer place-items-center rounded-ui border border-line bg-canvas text-muted hover:border-fg hover:text-fg disabled:cursor-wait disabled:opacity-40'
const barButton =
  'inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-ui border border-line bg-canvas px-[11px] text-[13px] font-medium hover:border-fg disabled:cursor-wait disabled:opacity-40'

const icon = (i: typeof Delete02Icon, size = 15) => (
  <HugeiconsIcon icon={i} size={size} strokeWidth={1.8} aria-hidden="true" />
)

/**
 * The Notas list (#105 board) and, with `trash`, the Papelera (#170): data-table-1's table, plus data-table-2's
 * checkboxes and action bar in the Papelera only.
 */
export function PostTable({
  rows,
  trash,
  canDelete,
  empty,
}: {
  rows: Row[]
  trash: boolean
  canDelete: boolean
  /** Shown instead of the table when there are no rows. */
  empty: ReactNode
}) {
  const toast = useToast()
  const [pending, startTransition] = useTransition()
  const [picked, setPicked] = useState<number[]>([])
  const [confirming, setConfirming] = useState(false)
  // Rows that left the page (restored, deleted) are no longer selected.
  const selected = picked.filter((id) => rows.some((r) => r.id === id))

  const run = (
    work: () => Promise<{ serverError?: string; validationErrors?: unknown } | undefined>,
    done?: () => void,
  ) =>
    startTransition(async () => {
      const result = await work()
      if (!result || result.serverError || result.validationErrors)
        toast({ message: failed, tone: 'error' })
      else done?.()
    })

  const sendToTrash = (id: number) =>
    run(
      () => sendPostToTrash({ id }),
      () =>
        toast({
          message: 'Nota enviada a la Papelera',
          action: {
            label: 'Deshacer',
            onClick: () => run(() => restorePostsFromTrash({ ids: [id], asBefore: true })),
          },
        }),
    )
  const restore = () => {
    const n = selected.length
    run(
      () => restorePostsFromTrash({ ids: selected }),
      () => toast({ message: n === 1 ? 'Nota restaurada' : `${n} notas restauradas` }),
    )
  }
  const deleteForever = () => {
    const n = selected.length
    setConfirming(false)
    run(
      () => deletePostsFromTrash({ ids: selected }),
      () =>
        toast({
          message: n === 1 ? 'Nota eliminada para siempre' : `${n} notas eliminadas para siempre`,
        }),
    )
  }

  if (rows.length === 0) return <p className="px-3 py-10 text-center text-muted">{empty}</p>

  const all = selected.length === rows.length
  const flip = (id: number) =>
    setPicked(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])

  return (
    <div className="grid gap-3.5">
      {trash && selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-ui border border-line bg-nav px-3 py-2">
          <b aria-live="polite" className="me-2 font-semibold">
            {selected.length} {selected.length === 1 ? 'seleccionada' : 'seleccionadas'}
          </b>
          <button type="button" onClick={restore} disabled={pending} className={barButton}>
            {icon(RestoreBinIcon)}
            Restaurar
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={pending}
              className={`${barButton} text-hot-fg`}
            >
              {icon(Delete02Icon)}
              Eliminar para siempre
            </button>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse">
          <thead>
            <tr>
              {trash && (
                <th className={`${th} w-9 pe-0`}>
                  <Checkbox
                    checked={all}
                    mixed={selected.length > 0 && !all}
                    onChange={() => setPicked(all ? [] : rows.map((r) => r.id))}
                    label="Seleccionar todas"
                  />
                </th>
              )}
              <th className={`${th} w-[88px]`}>Imagen</th>
              <th className={th}>Título</th>
              <th className={`${th} w-[150px]`}>Estado</th>
              {trash ? (
                <th className={`${th} w-[150px]`}>Eliminada</th>
              ) : (
                <>
                  <th className={`${th} w-[130px]`}>Categoría</th>
                  <th className={`${th} w-[150px]`}>Publicada</th>
                  <th className={`${th} w-[92px]`}>
                    <span className="sr-only">Acciones</span>
                  </th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const [word, tint] = pills[row.state]
              const title = row.title || 'Sin título'
              return (
                <tr
                  key={row.id}
                  aria-selected={trash ? selected.includes(row.id) : undefined}
                  className="hover:bg-nav aria-selected:bg-nav"
                >
                  {trash && (
                    <td className={`${td} pe-0`}>
                      <Checkbox
                        checked={selected.includes(row.id)}
                        onChange={() => flip(row.id)}
                        label={`Seleccionar «${title}»`}
                      />
                    </td>
                  )}
                  <td className={td}>
                    {row.cover ? (
                      // eslint-disable-next-line @next/next/no-img-element -- Next.js's image optimizer is off: one file per image (#168)
                      <img
                        src={row.cover}
                        alt=""
                        className="block h-9 w-16 rounded-[4px] bg-chip object-cover"
                      />
                    ) : (
                      <span
                        title="Sin imagen"
                        className="grid h-9 w-16 place-items-center rounded-[4px] border-[1.5px] border-dashed border-field-line text-muted"
                      >
                        {icon(Image01Icon, 14)}
                      </span>
                    )}
                  </td>
                  <td className={td}>
                    {trash ? (
                      <span className={row.title ? 'font-medium' : 'text-muted italic'}>
                        {title}
                      </span>
                    ) : (
                      <AdminLink
                        href={`/notas/${row.id}`}
                        className={
                          row.title
                            ? 'font-medium hover:underline'
                            : 'text-muted italic hover:underline'
                        }
                      >
                        {title}
                      </AdminLink>
                    )}
                  </td>
                  <td className={td}>
                    <span
                      className={`inline-flex rounded-full px-[11px] py-[5px] text-[12.5px] leading-none font-semibold whitespace-nowrap ${tint}`}
                    >
                      {word}
                    </span>
                  </td>
                  {trash ? (
                    <td className={`${td} whitespace-nowrap tabular-nums`}>{row.deleted}</td>
                  ) : (
                    <>
                      <td className={td}>
                        {row.category ?? <span className="text-muted">—</span>}
                      </td>
                      <td className={`${td} whitespace-nowrap tabular-nums`}>
                        {row.published ?? <span className="text-muted">—</span>}
                      </td>
                      <td className={td}>
                        <span className="flex justify-end gap-1.5">
                          {row.siteUrl && (
                            <a
                              href={row.siteUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Ver en el sitio"
                              aria-label={`Ver «${title}» en el sitio`}
                              className={iconButton}
                            >
                              {icon(LinkSquare02Icon)}
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => sendToTrash(row.id)}
                            disabled={pending}
                            title="Enviar a la Papelera"
                            aria-label={`Enviar «${title}» a la Papelera`}
                            className={iconButton}
                          >
                            {icon(Delete02Icon)}
                          </button>
                        </span>
                      </td>
                    </>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`¿Eliminar ${selected.length} ${notes(selected.length)} para siempre?`}
        description="No se puede deshacer."
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn border-hot-fg bg-hot-fg text-canvas"
              onClick={deleteForever}
            >
              Eliminar para siempre
            </button>
          </>
        }
      />
    </div>
  )
}

/** data-table-2's checkbox, with its "some selected" dash. */
function Checkbox({
  checked,
  mixed = false,
  onChange,
  label,
}: {
  checked: boolean
  mixed?: boolean
  onChange: () => void
  label: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = mixed
  }, [mixed])
  return (
    <span className="relative inline-flex size-4 shrink-0 items-center justify-center">
      <input
        ref={ref}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        aria-label={label}
        className="peer size-4 shrink-0 cursor-pointer appearance-none rounded-[var(--rb-r-xs)] border border-fg/50 bg-canvas checked:border-transparent checked:bg-rb-accent indeterminate:border-transparent indeterminate:bg-rb-accent hover:not-checked:border-fg"
      />
      <HugeiconsIcon
        icon={mixed ? MinusSignIcon : Tick02Icon}
        size={12}
        strokeWidth={2.5}
        aria-hidden="true"
        className="pointer-events-none absolute text-rb-accent-fg opacity-0 peer-checked:opacity-100 peer-indeterminate:opacity-100"
      />
    </span>
  )
}
