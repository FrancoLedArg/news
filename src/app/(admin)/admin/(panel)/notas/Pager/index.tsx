import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons'

import { AdminLink } from '@/components/admin/AdminLink'

const button =
  'inline-grid size-8 place-items-center rounded-ui border border-line text-muted hover:border-fg hover:text-fg aria-disabled:pointer-events-none aria-disabled:opacity-40'

/** Under the list: "1–25 de 214" and the arrows (#105 board, data-table-1's pages). Hidden on an empty list. */
export function Pager({
  page,
  perPage,
  shown,
  total,
  params,
}: {
  page: number
  perPage: number
  shown: number
  total: number
  /** The list's other filters, kept on every page. */
  params: Record<string, string | number | undefined>
}) {
  if (shown === 0) return null
  const first = (page - 1) * perPage + 1
  const href = (to: number) => {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, String(value))
    if (to > 1) query.set('pagina', String(to))
    return `/notas${query.size ? `?${query}` : ''}`
  }
  const arrow = (to: number, label: string, icon: typeof ArrowLeft01Icon, off: boolean) =>
    off ? (
      <span role="link" aria-disabled="true" aria-label={label} className={button}>
        <HugeiconsIcon icon={icon} size={15} strokeWidth={1.8} aria-hidden="true" />
      </span>
    ) : (
      <AdminLink href={href(to)} aria-label={label} className={button}>
        <HugeiconsIcon icon={icon} size={15} strokeWidth={1.8} aria-hidden="true" />
      </AdminLink>
    )

  return (
    <nav
      aria-label="Páginas"
      className="flex items-center justify-between gap-3 pt-1 text-[13px] text-muted"
    >
      <span className="tabular-nums">
        {first}–{first + shown - 1} de {total.toLocaleString('es-AR')}
      </span>
      <span className="flex gap-1.5">
        {arrow(page - 1, 'Página anterior', ArrowLeft01Icon, page === 1)}
        {arrow(page + 1, 'Página siguiente', ArrowRight01Icon, first + shown - 1 >= total)}
      </span>
    </nav>
  )
}
