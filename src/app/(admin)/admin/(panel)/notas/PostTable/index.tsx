'use client'

import { Delete02Icon, LinkSquare02Icon } from '@hugeicons/core-free-icons'
import { type ReactNode, useRef } from 'react'

import { restorePostsFromTrash, sendPostToTrash } from '@/actions/postTrash'
import { AdminLink } from '@/components/admin/AdminLink'
import { Icon } from '@/components/admin/Icon'
import { useToast } from '@/components/admin/Toasts'
import { td, th } from '@/components/admin/TrashTable'
import { useRun } from '@/hooks/useRun'
import type { PostState } from '@/utils/postState'

import { CoverThumb } from '../CoverThumb'
import { StatePill } from '../StatePill'

/** One post as the Notas list and its Papelera show it. */
export type Row = {
  id: number
  title: string | null
  state: PostState
  category: string | null
  cover: string | null
  /** "Hoy 08:40"; null when never published. */
  published: string | null
  deleted: string | null
  /** The post on the site, only while it is live. */
  siteUrl: string | null
}

const iconButton =
  'inline-grid size-8 cursor-pointer place-items-center rounded-ui border border-line bg-canvas text-muted hover:border-fg hover:text-fg aria-disabled:cursor-wait aria-disabled:opacity-40'

export function PostTable({ rows, empty }: { rows: Row[]; empty: ReactNode }) {
  const toast = useToast()
  const { pending, run } = useRun()
  // Focus lands here once its row is gone; the same element holds the empty state.
  const rootRef = useRef<HTMLDivElement>(null)

  const sendToTrash = (id: number) =>
    run(
      () => sendPostToTrash({ id }),
      () => {
        rootRef.current?.focus()
        toast({
          message: 'Nota enviada a la Papelera',
          action: {
            label: 'Deshacer',
            onClick: () =>
              run(
                () => restorePostsFromTrash({ ids: [id], asBefore: true }),
                () => {},
              ),
          },
        })
      },
    )

  if (rows.length === 0)
    return (
      <div ref={rootRef} tabIndex={-1} className="outline-none">
        <p className="px-3 py-10 text-center text-muted">{empty}</p>
      </div>
    )

  return (
    // relative: the sr-only "Acciones" is absolute; without it, it escapes the scroll box and widens the phone page.
    <div ref={rootRef} tabIndex={-1} className="relative overflow-x-auto outline-none">
      <table className="w-full min-w-[760px] border-collapse">
        <thead>
          <tr>
            <th className={`${th} w-[88px]`}>Imagen</th>
            <th className={th}>Título</th>
            <th className={`${th} w-[150px]`}>Estado</th>
            <th className={`${th} w-[130px]`}>Categoría</th>
            <th className={`${th} w-[150px]`}>Publicada</th>
            <th className={`${th} w-[92px]`}>
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const title = row.title || 'Sin título'
            return (
              <tr key={row.id} className="hover:bg-nav">
                <td className={td}>
                  <CoverThumb src={row.cover} />
                </td>
                <td className={td}>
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
                </td>
                <td className={td}>
                  <StatePill state={row.state} />
                </td>
                <td className={td}>{row.category ?? <span className="text-muted">—</span>}</td>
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
                        <Icon icon={LinkSquare02Icon} size={15} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!pending) sendToTrash(row.id)
                      }}
                      aria-disabled={pending}
                      title="Enviar a la Papelera"
                      aria-label={`Enviar «${title}» a la Papelera`}
                      className={iconButton}
                    >
                      <Icon icon={Delete02Icon} size={15} />
                    </button>
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
