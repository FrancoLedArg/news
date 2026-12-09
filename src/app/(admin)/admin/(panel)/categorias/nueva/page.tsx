import { AdminPage } from '@/components/admin/AdminPage'
import { requireStaff } from '@/lib/auth/requireStaff'

import { CategoryForm, categoryFormId } from '../CategoryForm'

/** Nueva categoría: the same form as editing one (#110). */
export default async function NewCategoryPage() {
  await requireStaff({ category: ['edit'] })
  return (
    <AdminPage
      title="Nueva categoría"
      crumbs={[{ label: 'Categorías', href: '/categorias' }, { label: 'Nueva categoría' }]}
      actions={
        <button type="submit" form={categoryFormId} className="btn">
          Guardar
        </button>
      }
    >
      <CategoryForm />
    </AdminPage>
  )
}
