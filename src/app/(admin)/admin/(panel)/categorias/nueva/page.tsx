import { requireStaff } from '@/lib/auth/requireStaff'

import { CategoryForm } from '../CategoryForm'

export default async function NewCategoryPage() {
  await requireStaff({ category: ['edit'] })
  return <CategoryForm />
}
