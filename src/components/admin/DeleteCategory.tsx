import type { BeforeDocumentControlsServerProps } from 'payload'

import { categoryUsage } from '@/lib/categoryUsage'
import { DeleteCategoryBox } from './DeleteCategoryBox'

/** The category form's "Eliminar" button, with what the delete box needs to say. */
export async function DeleteCategory({ id, payload }: BeforeDocumentControlsServerProps) {
  if (id === undefined) return null
  const [category, usage, others] = await Promise.all([
    payload.findByID({
      collection: 'categories',
      id,
      depth: 0,
      select: { name: true, slug: true },
    }),
    categoryUsage(payload, Number(id)),
    payload.find({
      collection: 'categories',
      where: { id: { not_equals: id } },
      sort: '_order',
      pagination: false,
      select: { name: true },
    }),
  ])
  return (
    <DeleteCategoryBox
      id={category.id}
      name={category.name}
      slug={category.slug ?? ''}
      {...usage}
      others={others.docs.map(({ id, name }) => ({ id, name }))}
    />
  )
}
