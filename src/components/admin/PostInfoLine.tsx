import type { DateFieldServerProps } from 'payload'

import { PostInfoLineClient } from './PostInfoLineClient'

/** The post form's read-only author line. Escrita por is whoever created the post (#106). */
export async function PostInfoLine({ data, payload, req }: DateFieldServerProps) {
  const author = data?.author
  const id = typeof author === 'object' && author ? author.id : author
  const name = id
    ? (await payload.findByID({ collection: 'staff', id, select: { name: true }, req }))?.name
    : req.user?.name
  return <PostInfoLineClient author={name ?? '—'} />
}
