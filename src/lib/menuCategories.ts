import type { Payload } from 'payload'

/** Categories for the menu, empty ones too (#94), in the order staff dragged them. */
export async function menuCategories(payload: Payload) {
  const { docs } = await payload.find({
    collection: 'categories',
    sort: '_order',
    pagination: false,
    select: { name: true, slug: true },
  })
  return docs
}
