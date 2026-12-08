import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { can } from '@/lib/auth/permissions'
import { requireStaff } from '@/lib/auth/requireStaff'
import { categoriesAZ } from '@/utils/db/categories'
import { imageUrl } from '@/utils/db/images'
import { postForEdit } from '@/utils/db/posts'

import { PostForm } from '../PostForm'

type Props = { params: Promise<{ id: string }> }

// A post in the Papelera is not edited: it comes back with Restaurar first (#170).
const findPost = cache(async (id: string) => {
  const post = /^\d{1,9}$/.test(id) ? await postForEdit(Number(id)) : undefined
  return post && !post.deletedAt ? post : undefined
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await findPost((await params).id)
  return { title: post?.title || 'Nota sin título' }
}

/** A post's form (#106), with the changes waiting in `draft` on top of what is published. */
export default async function EditPostPage({ params }: Props) {
  const { user } = await requireStaff({ post: ['edit'] })
  const post = await findPost((await params).id)
  if (!post) notFound()
  const categories = await categoriesAZ()
  const { cover, ...saved } = post

  return (
    <PostForm
      post={{
        ...saved,
        cover: cover && { ...cover, url: imageUrl(cover) },
      }}
      categories={categories.map(({ id, name }) => ({ id, name }))}
      author={post.author}
      canPublish={can(user.role, { post: ['publish'] })}
    />
  )
}
