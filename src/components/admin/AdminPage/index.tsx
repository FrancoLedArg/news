import type { ReactNode } from 'react'

import { AdminLink } from '@/components/admin/AdminLink'

type Crumb = { label: string; href?: string }

const today = new Intl.DateTimeFormat('es-AR', {
  timeZone: 'America/Argentina/Buenos_Aires',
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

/**
 * Every admin page's frame (look A, #103): the breadcrumb bar, starting at "Inicio" (#171), then the title with
 * room for buttons on its right, then the page.
 *
 *   <AdminPage title="Notas" crumbs={[{ label: 'Notas' }]} actions={<AdminLink className="btn" …>}>…</AdminPage>
 */
export function AdminPage({
  title,
  subtitle,
  crumbs = [],
  actions,
  children,
}: {
  title: string
  /** A quiet line under the title. */
  subtitle?: ReactNode
  /** After "Inicio"; the last one is this page (no link). */
  crumbs?: Crumb[]
  actions?: ReactNode
  children?: ReactNode
}) {
  const trail: Crumb[] = [{ label: 'Inicio', href: crumbs.length ? '/' : undefined }, ...crumbs]
  const date = today.format(new Date()).replace(',', '')

  return (
    <>
      {/* On a phone the menu bar above names the page instead (#103). */}
      <div className="hidden min-h-[54px] items-center justify-between gap-3 border-b border-line px-7 py-3 text-[13px] text-muted lg:flex">
        <nav aria-label="Ruta">
          <ol className="flex flex-wrap items-center gap-1.5">
            {trail.map((crumb, i) => (
              <li key={i} className="flex items-center gap-1.5">
                {i > 0 && <span aria-hidden="true">/</span>}
                {crumb.href ? (
                  <AdminLink href={crumb.href} className="hover:text-fg hover:underline">
                    {crumb.label}
                  </AdminLink>
                ) : (
                  <b aria-current="page" className="font-semibold text-fg">
                    {crumb.label}
                  </b>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <span className="hidden first-letter:uppercase sm:block">{date}</span>
      </div>
      <div className="grid content-start gap-5 px-4 py-[18px] lg:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-semibold tracking-[-0.01em] lg:text-[28px]">{title}</h1>
            {subtitle && <p className="mt-0.5 text-muted">{subtitle}</p>}
          </div>
          {actions}
        </div>
        {children}
      </div>
    </>
  )
}
