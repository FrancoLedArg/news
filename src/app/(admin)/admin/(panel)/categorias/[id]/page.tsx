import { notFound } from 'next/navigation'

import { requireStaff } from '@/lib/auth/requireStaff'
import { categoriesAZ, categoryForEdit } from '@/utils/db/categories'

import { CategoryForm } from '../CategoryForm'
import { DeleteBox } from './DeleteBox'
import { idParam } from '@/utils/dbId'

export default async function CategoryPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff({ category: ['edit'] })
  const { id } = await params
  const categoryId = idParam(id)
  const category = categoryId && (await categoryForEdit(categoryId))
  if (!category) notFound()
  const others = (await categoriesAZ()).filter((c) => c.id !== category.id)

  return (
    // A new key after each save, so the form starts again from what was saved.
    <CategoryForm
      key={category.updatedAt.getTime()}
      category={category}
      actions={<DeleteBox category={category} others={others} />}
    />
  )
}
