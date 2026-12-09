import type { ReactNode } from 'react'

import { AdminLink } from '@/components/admin/AdminLink'
import { timeZone } from '@/utils/argentinaTime'

type Crumb = { label: string; href?: string }

const today = new Intl.DateTimeFormat('es-AR', {
  timeZone,
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

/** The breadcrumb bar, starting at "Inicio" (#171), with today's date. The post form uses it without AdminPage. */
export function AdminCrumbs({ crumbs = [] }: { crumbs?: Crumb[] }) {
  const trail: Crumb[] = [{ label: 'Inicio', href: crumbs.length ? '/' : undefined }, ...crumbs]
  const date = today.format(new Date()).replace(',', '')
  return (
    // On a phone the menu bar above names the page instead (#103).
    <div className="hidden min-h-[54px] items-center justify-between gap-3 border-b border-line px-7 py-3 text-[13px] text-muted lg:flex">
      <nav aria-label="Ruta" className="min-w-0">
        <ol className="flex items-center gap-1.5">
          {trail.map((crumb, i) => (
            <li key={i} className="flex min-w-0 items-center gap-1.5">
              {i > 0 && <span aria-hidden="true">/</span>}
              {crumb.href ? (
                <AdminLink href={crumb.href} className="hover:text-fg hover:underline">
                  {crumb.label}
                </AdminLink>
              ) : (
                <b aria-current="page" className="max-w-[560px] truncate font-semibold text-fg">
                  {crumb.label}
                </b>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <span className="hidden shrink-0 first-letter:uppercase sm:block">{date}</span>
    </div>
  )
}

/**
 * Every admin page's frame (look A, #103): the breadcrumb bar, starting at "Inicio" (#171), then the title with
 * room for buttons on its right, then the page.
 *
 *   <AdminPage title="Notas" crumbs={[{ label: 'Notas' }]} actions={<AdminLink className="btn" …>}>…</AdminPage>
 */
export function AdminPage({
  title,
  crumbs = [],
  description,
  back,
  actions,
  children,
}: {
  title: string
  /** After "Inicio"; the last one is this page (no link). */
  crumbs?: Crumb[]
  /** One line under the title: what the page is for, or "Modificado hace …" (#152). */
  description?: ReactNode
  /** "← Volver a Staff" above the title (#152). */
  back?: { label: string; href: string }
  actions?: ReactNode
  children?: ReactNode
}) {
  return (
    <>
      <AdminCrumbs crumbs={crumbs} />
      <div className="grid content-start gap-5 px-4 py-[18px] lg:p-7">
        {back && (
          <AdminLink
            href={back.href}
            className="-mb-1 self-start text-[14px] font-medium text-muted hover:text-fg"
          >
            <span aria-hidden="true">← </span>
            {back.label}
          </AdminLink>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[24px] leading-[1.15] font-semibold tracking-[-0.01em] lg:text-[28px]">
              {title}
            </h1>
            {description && <p className="mt-1.5 text-[15px] text-muted">{description}</p>}
          </div>
          {actions}
        </div>
        {children}
      </div>
    </>
  )
}
