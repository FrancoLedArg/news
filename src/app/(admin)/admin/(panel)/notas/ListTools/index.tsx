'use client'

import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowDown01Icon, Search01Icon } from '@hugeicons/core-free-icons'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { type ReactNode, useEffect, useState } from 'react'

const box =
  'flex h-10 items-center gap-2 rounded-ui border border-line bg-canvas px-3 text-muted focus-within:border-fg'

/**
 * Above the list (#105 board): search by title, updated after a short pause (#170), then Estado and Categoría.
 * The Papelera has the search only. Each change goes into the address and back to page 1.
 */
export function ListTools({
  trash,
  categories,
}: {
  trash: boolean
  categories: { id: number; name: string }[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')

  const go = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('pagina')
    router.replace(next.size ? `${pathname}?${next}` : pathname)
  }

  useEffect(() => {
    if (q === (params.get('q') ?? '')) return
    const timer = window.setTimeout(() => go('q', q.trim()), 300)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new search text starts the pause
  }, [q])

  const select = (label: string, key: string, options: [string, string][]): ReactNode => (
    <label className={`${box} pe-1 text-[13px] max-sm:flex-1`}>
      {label}
      <span className="relative flex flex-1 items-center">
        <select
          value={params.get(key) ?? ''}
          onChange={(e) => go(key, e.target.value)}
          className="h-9 w-full cursor-pointer appearance-none bg-transparent ps-0.5 pe-6 text-[14px] text-fg focus:outline-none"
        >
          {options.map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={15}
          strokeWidth={1.8}
          aria-hidden="true"
          className="pointer-events-none absolute end-1"
        />
      </span>
    </label>
  )

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <label className={`${box} min-w-60 flex-1 max-sm:basis-full`}>
        <HugeiconsIcon icon={Search01Icon} size={17} strokeWidth={1.8} aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por título"
          aria-label="Buscar por título"
          autoComplete="off"
          maxLength={200}
          className="h-full min-w-0 flex-1 bg-transparent text-fg placeholder:text-muted focus:outline-none"
        />
      </label>
      {!trash && (
        <>
          {select('Estado', 'estado', [
            ['', 'Todas'],
            ['borradores', 'Borradores'],
            ['pendientes', 'Pendientes'],
            ['publicadas', 'Publicadas'],
          ])}
          {select('Categoría', 'categoria', [
            ['', 'Todas'],
            ...categories.map((c): [string, string] => [String(c.id), c.name]),
          ])}
        </>
      )}
    </div>
  )
}
