import Link from 'next/link'

import { Logo, siteName } from '@/components/Logo'
import type { Menu } from '@/lib/menuCategories'

/**
 * The footer (React Bits Pro footer-1, adapted; round 3, #66): black, a link to every category, and the name huge
 * behind the columns. Links to pages that don't exist yet (Sobre nosotros, Publicitá, Contacto, Instagram) wait for #71.
 */
export function SiteFooter({ categories }: { categories: Menu['all'] }) {
  return (
    <footer className="relative overflow-hidden bg-ink px-4 pt-12 pb-6 text-paper sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
      <div className="relative z-10 mx-auto max-w-page">
        <div className="grid border-t-2 border-paper lg:grid-cols-[1.4fr_3fr]">
          <div className="flex flex-col gap-6 py-8 lg:pr-10">
            <Logo inverted className="self-start" />
            <p className="max-w-[22rem] font-display text-headline-xs sm:text-headline-sm">
              Noticias, entrevistas y lecturas largas desde Santiago del Estero.{' '}
              <mark className="bg-marker px-1 text-ink">Sin pedir permiso.</mark>
            </p>
          </div>
          <nav
            aria-label="Todas las secciones"
            className="border-t border-paper/20 py-8 lg:border-t-0 lg:border-l lg:pl-8"
          >
            <h2 className="rotulo mb-5 text-[12px] text-marker">Secciones</h2>
            <ul className="columns-2 gap-x-8 sm:columns-3">
              {categories.map((category) => (
                <li key={category.id} className="break-inside-avoid">
                  <Link
                    href={`/categoria/${category.slug}`}
                    className="group inline-flex min-h-9 items-center text-[16px] hover:text-ink focus-visible:text-ink"
                  >
                    <span className="sweep px-0.5">{category.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="flex flex-col gap-2 border-t border-paper/20 py-5 text-[13px] text-paper/70 sm:flex-row sm:justify-between">
          <p>
            © {new Date().getFullYear()} {siteName}. Santiago del Estero, Argentina.
          </p>
          <p>Hecho en la fotocopiadora de la esquina.</p>
        </div>
      </div>
      <p
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-[4vw] text-center font-display text-[21vw] leading-[0.8] tracking-[-0.06em] text-paper/8 select-none"
      >
        {siteName}
      </p>
    </footer>
  )
}
