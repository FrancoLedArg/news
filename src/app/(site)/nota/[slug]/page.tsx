import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { PostPage } from '@/components/PostPage'
import { imageUrl } from '@/utils/db/images'
import { livePost } from '@/utils/db/posts'

// No posts at build time: each renders on its first visit, then stays cached until a save refreshes it (ADR 0003).
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ slug: string }> }

// The page and its metadata need the same post; cache() reads it once per render.
const findPost = cache(livePost)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await findPost((await params).slug)
  if (!post) return {}
  const { cover } = post
  return {
    title: post.title,
    description: post.summary,
    // What WhatsApp and Facebook show when the link is shared.
    openGraph: {
      type: 'article',
      title: post.title ?? undefined,
      description: post.summary ?? undefined,
      images: cover
        ? [{ url: imageUrl(cover), width: cover.width, height: cover.height }]
        : undefined,
    },
  }
}

/** A live post's page; the admin's Vista previa draws the same PostPage. */
export default async function LivePostPage({ params }: Props) {
  const post = await findPost((await params).slug)
  if (!post) notFound()
  return <PostPage post={post} />
}
