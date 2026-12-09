import { notFound } from 'next/navigation'

import { AdminPage } from '@/components/admin/AdminPage'
import { requireStaff } from '@/lib/auth/requireStaff'
import { categoriesAZ, categoryForEdit } from '@/utils/db/categories'

import { CategoryForm, categoryFormId } from '../CategoryForm'
import { DeleteBox } from './DeleteBox'
import { idParam } from '@/utils/dbId'

/** A category's page (#110): the form, with Eliminar and Guardar in the title row. */
export default async function CategoryPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff({ category: ['edit'] })
  const { id } = await params
  const categoryId = idParam(id)
  const category = categoryId && (await categoryForEdit(categoryId))
  if (!category) notFound()
  const others = (await categoriesAZ()).filter((c) => c.id !== category.id)

  return (
    <AdminPage
      title={category.name}
      crumbs={[{ label: 'Categorías', href: '/categorias' }, { label: category.name }]}
      actions={
        <div className="flex items-center gap-2">
          <DeleteBox category={category} others={others} />
          <button type="submit" form={categoryFormId} className="btn">
            Guardar
          </button>
        </div>
      }
    >
      {/* A new key after each save, so the form starts again from what was saved. */}
      <CategoryForm key={category.updatedAt.getTime()} category={category} />
    </AdminPage>
  )
}
