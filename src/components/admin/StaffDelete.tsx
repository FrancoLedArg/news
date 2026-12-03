import type { UIFieldServerProps } from 'payload'

import { countPostsBy } from '@/collections/Staff'

import { StaffDeleteButton } from './StaffDeleteButton'

/** The Eliminar card on a staff member's page, with their post count. Hidden on a new person and on your own account. */
export async function StaffDelete({ id, payload, user }: UIFieldServerProps) {
  if (id === undefined || String(id) === String(user?.id)) return null
  return <StaffDeleteButton id={id} posts={await countPostsBy(payload, id)} />
}
