import Link from 'next/link'

import { Logo } from '@/components/Logo'
import { SectionsMenu } from '@/components/SectionsMenu'
import type { Menu } from '@/lib/menuCategories'

/**
 * Header A "Una línea" (React Bits Pro navigation-15, adapted; round 3, #66): one paper bar on a photocopy edge, not
 * sticky, the same height at every width. The logo, the 6 main categories as signs the highlighter sweeps on hover
 * (wide screens only), then "Secciones", which opens every category.
 */
export function SiteHeader({ menu }: { menu: Menu }) {
  return (
    <header className="relative z-40 border-b-2 border-ink bg-paper text-ink after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:mt-0.5 after:h-[7px] after:bg-[radial-gradient(var(--ink)_0.9px,transparent_1.3px)] after:bg-size-[4px_4px] after:opacity-55 after:content-['']">
      <div className="mx-auto flex h-16 max-w-page items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Logo />
        <nav aria-label="Categorías" className="hidden min-w-0 xl:block">
          {/* shortcut: a very long category name is cut at the bar's end instead of wrapping; fine for usual names. */}
          <ul className="flex items-center gap-1 overflow-hidden">
            {menu.main.map((category) => (
              <li key={category.id} className="shrink-0">
                <Link
                  href={`/categoria/${category.slug}`}
                  className="rotulo group inline-flex h-11 items-center whitespace-nowrap text-[13px]"
                >
                  <span className="sweep px-1.5 py-1">{category.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <SectionsMenu {...menu} />
      </div>
    </header>
  )
}
