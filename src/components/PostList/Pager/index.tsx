import Link from 'next/link'

import { pageNumbers } from '../paging'

const cell = 'inline-grid h-11 min-w-11 place-items-center px-2.5 font-semibold'
const word = `${cell} label text-tab hover:bg-paper-2`

/**
 * "‹ Anterior 1 2 3 … 18 Siguiente ›" (#94). In a narrow list (an `@container` under 600px, a phone) the words hide
 * behind the arrows so the numbers fit in one line; screen readers still read them.
 */
export function Pager({
  basePath,
  current,
  last,
}: {
  basePath: string
  current: number
  last: number
}) {
  const href = (page: number) => (page === 1 ? basePath || '/' : `${basePath}/pagina/${page}`)
  return (
    <nav aria-label="Páginas" className="mt-8 flex flex-wrap items-center gap-1">
      {current > 1 && (
        <Link href={href(current - 1)} className={word}>
          <span>
            <span aria-hidden>‹ </span>
            <span className="@max-[600px]:sr-only">Anterior</span>
          </span>
        </Link>
      )}
      {pageNumbers(current, last).map((page, i) =>
        page === '…' ? (
          <span key={`gap-${i}`} aria-hidden className={`${cell} min-w-6 px-0 text-muted`}>
            …
          </span>
        ) : page === current ? (
          <span key={page} aria-current="page" className={`${cell} bg-ink text-paper`}>
            {page}
          </span>
        ) : (
          <Link key={page} href={href(page)} className={`${cell} hover:bg-paper-2`}>
            {page}
          </Link>
        ),
      )}
      {current < last && (
        <Link href={href(current + 1)} className={word}>
          <span>
            <span className="@max-[600px]:sr-only">Siguiente</span>
            <span aria-hidden> ›</span>
          </span>
        </Link>
      )}
    </nav>
  )
}
