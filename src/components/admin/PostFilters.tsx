import type { BeforeListTableServerProps } from 'payload'

import { PostFiltersForm } from './PostFiltersForm'

/** Above the post list: the Estado and Categoría filters (#105). */
export async function PostFilters({ payload }: BeforeListTableServerProps) {
  const { docs } = await payload.find({
    collection: 'categories',
    sort: '_order',
    pagination: false,
    select: { name: true },
  })
  return (
    <PostFiltersForm
      categories={docs.map(({ id, name }) => ({ label: name, value: String(id) }))}
    />
  )
}
