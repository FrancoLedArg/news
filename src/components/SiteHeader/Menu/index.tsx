'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react'

type Category = { id: number; name: string; slug: string }

// Desktop: 2 columns of 11 rows fit beside Más leídas (600px). Phone: the first 6.
const deskRows = 11
const phoneCount = 6

const outlined =
  'label inline-flex items-center gap-2.5 border-2 border-ink text-tab text-ink cursor-pointer hover:bg-ink hover:text-paper'

/**
 * The Menú button and the panel it opens (#90, #93). Desktop: categories | Más leídas | weather and dollar. Phone:
 * the categories, then the same widgets at full width. It closes on Escape, on the dark area and on any page change.
 */
export function Menu({
  categories,
  mostRead,
  weather,
  dollar,
}: {
  categories: Category[]
  mostRead: ReactNode
  weather: ReactNode
  dollar: ReactNode
}) {
  const pathname = usePathname()
  // Open on one address only, so going to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === pathname
  const button = useRef<HTMLButtonElement>(null)
  const close = () => setOpenOn(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpenOn(null)
      button.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // A link to the page already open doesn't change the address: close on any link click too.
  const closeOnLink = (event: MouseEvent) => {
    if ((event.target as Element).closest('a')) close()
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={open ? 'menu' : undefined}
        onClick={() => setOpenOn(open ? null : pathname)}
        className={`${outlined} h-10 px-3.5 whitespace-nowrap ${open ? 'bg-ink text-paper' : ''}`}
      >
        <Burger open={open} />
        Menú
      </button>
      {open && (
        <>
          <div
            aria-hidden
            onClick={close}
            className="absolute inset-x-0 top-full h-svh bg-ink/45"
          />
          <div
            id="menu"
            onClick={closeOnLink}
            className="absolute inset-x-0 top-full max-h-[calc(100svh-66px)] overflow-y-auto overscroll-contain border-b-6 border-ink bg-paper"
          >
            <div className="page grid gap-6 pt-4 pb-7 min-[900px]:grid-cols-[minmax(0,1fr)_var(--side-column)_var(--side-column)] min-[900px]:items-start min-[900px]:gap-8 min-[900px]:pt-5">
              <Categories categories={categories} />
              <div className="min-[900px]:aspect-[1/2]">{mostRead}</div>
              <div className="grid gap-6 min-[900px]:gap-4">
                <div className="min-[900px]:aspect-square">{weather}</div>
                <div className="min-[900px]:aspect-square">{dollar}</div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}

/** Three lines; an X while the menu is open. */
function Burger({ open }: { open: boolean }) {
  const line = 'absolute inset-x-0 h-0.5 bg-current'
  return (
    <span aria-hidden className="relative block h-3 w-4">
      <span className={`${line} top-0 ${open ? 'translate-y-[5px] rotate-45' : ''}`} />
      <span className={`${line} top-[5px] ${open ? 'opacity-0' : ''}`} />
      <span className={`${line} bottom-0 ${open ? '-translate-y-[5px] -rotate-45' : ''}`} />
    </span>
  )
}

/**
 * Every category, in the same size, A to Z. What doesn't fit (past 22 on desktop, 6 on a phone) waits behind "Ver
 * todas" and is really hidden, so the keyboard can't reach it.
 */
function Categories({ categories }: { categories: Category[] }) {
  const [all, setAll] = useState(false)
  const count = categories.length
  const rows = all ? Math.ceil(count / 2) : Math.min(deskRows, Math.ceil(count / 2))
  const hidden = (i: number) =>
    all ? '' : i >= deskRows * 2 ? 'hidden' : i >= phoneCount ? 'max-[899px]:hidden' : ''
  // The button only shows on the screens where something is hidden.
  const moreButton = count > deskRows * 2 ? '' : 'min-[900px]:hidden'

  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-baseline justify-between border-t-2 border-ink pt-2.5">
        <span className="label text-ink">Categorías</span>
        <span className="text-meta text-muted">{count}</span>
      </div>
      <nav aria-label="Categorías">
        <ul
          style={{ '--rows': rows } as CSSProperties}
          className="min-[900px]:grid min-[900px]:grid-flow-col min-[900px]:grid-cols-2 min-[900px]:grid-rows-[repeat(var(--rows),48px)] min-[900px]:gap-x-7"
        >
          {categories.map((category, i) => (
            <li key={category.id} className={hidden(i)}>
              <Link
                href={`/categoria/${category.slug}`}
                className="group flex min-h-12 items-center justify-between gap-3 border-b border-rule text-menu font-medium text-ink min-[900px]:h-12 min-[900px]:text-menu-wide"
              >
                <span className="sweep">{category.name}</span>
                <span aria-hidden className="text-table text-muted">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {count > phoneCount && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
          className={`${outlined} mt-3 h-12 w-full justify-center ${moreButton}`}
        >
          {all ? 'Ver menos' : `Ver todas las categorías (${count})`}
        </button>
      )}
    </div>
  )
}
