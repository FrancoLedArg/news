import type { Metadata } from 'next'

import { can } from '@/lib/auth/permissions'
import { requireStaff } from '@/lib/auth/requireStaff'
import { categoriesAZ } from '@/utils/db/categories'

import { PostForm } from '../PostForm'

export const metadata: Metadata = { title: 'Nueva nota' }

/** Nueva nota (#106): the empty form. Opening it saves nothing; the first autosave creates the post (#170). */
export default async function NewPostPage() {
  const { user } = await requireStaff({ post: ['create'] })
  const categories = await categoriesAZ()
  return (
    <PostForm
      categories={categories.map(({ id, name }) => ({ id, name }))}
      author={user.name}
      canPublish={can(user.role, { post: ['publish'] })}
    />
  )
}
