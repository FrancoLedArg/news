import { HugeiconsIcon } from '@hugeicons/react'
import { Add01Icon } from '@hugeicons/core-free-icons'

import { AdminLink } from '@/components/admin/AdminLink'
import { AdminPage } from '@/components/admin/AdminPage'
import { requireStaff } from '@/lib/auth/requireStaff'
import { categoriesForAdmin } from '@/utils/db/categories'

const number = (n: number) => n.toLocaleString('es-AR')

const newButton = (
  <AdminLink href="/categorias/nueva" className="btn">
    <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={1.8} aria-hidden="true" />
    Nueva categoría
  </AdminLink>
)

/** Categorías (#110 option A, #170): every category A to Z, no drag. Its row opens the form. */
export default async function CategoriesPage() {
  await requireStaff({ category: ['edit'] })
  const rows = await categoriesForAdmin()

  return (
    <AdminPage title="Categorías" crumbs={[{ label: 'Categorías' }]} actions={newButton}>
      {rows.length === 0 ? (
        <p className="text-muted">Todavía no hay categorías.</p>
      ) : (
        <>
          <table className="w-full border-collapse [&_td]:border-b [&_td]:border-line [&_td]:p-3 [&_th]:border-b [&_th]:border-line [&_th]:px-3 [&_th]:py-2.5 [&_th]:text-left [&_th]:text-[12px] [&_th]:font-semibold [&_th]:whitespace-nowrap [&_th]:text-muted">
            <thead>
              <tr>
                <th>Nombre</th>
                <th className="max-md:hidden">Descripción</th>
                <th className="w-[90px] text-right!">Notas</th>
                <th className="w-[230px] max-sm:hidden">Dirección</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="hover:[&>td]:bg-chip/60">
                  <td>
                    <AdminLink href={`/categorias/${c.id}`} className="font-medium hover:underline">
                      {c.name}
                    </AdminLink>
                  </td>
                  <td className="max-w-0 max-md:hidden">
                    {/* One line, cut (#110). */}
                    <p className="truncate text-muted">{c.description || '—'}</p>
                  </td>
                  <td className="text-right tabular-nums">{number(c.posts)}</td>
                  <td className="font-mono text-[12.5px] text-muted max-sm:hidden">
                    /categoria/{c.slug}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[13px] text-muted">
            {rows.length === 1 ? '1 categoría' : `${number(rows.length)} categorías`}
          </p>
        </>
      )}
    </AdminPage>
  )
}
