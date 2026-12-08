import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { CountVisit } from '@/components/CountVisit'
import { KeepReading } from '@/components/KeepReading'
import { PostText } from '@/components/PostText'
import { UploadedImage } from '@/components/UploadedImage'
import { WithSideColumn } from '@/components/WithSideColumn'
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

const formatDate = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'long',
  timeZone: 'America/Argentina/Buenos_Aires',
}).format

export default async function PostPage({ params }: Props) {
  const post = await findPost((await params).slug)
  if (!post) notFound()

  // shortcut: no "Por <autor>" until ticket 2 (#174) adds staff and posts.author_id.
  return (
    <WithSideColumn sticky>
      <article className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-bold">{post.title}</h1>
        <p className="mt-3 text-lg text-neutral-700">{post.summary}</p>
        {post.cover && (
          <figure className="mt-6">
            <UploadedImage image={post.cover} className="aspect-video w-full object-cover" />
            {(post.coverCaption || post.photoCredit) && (
              <figcaption className="mt-2 text-sm text-neutral-600">
                {post.coverCaption}{' '}
                {post.photoCredit && <span className="text-neutral-500">{post.photoCredit}</span>}
              </figcaption>
            )}
          </figure>
        )}
        {post.publishedAt && (
          <p className="mt-4 text-sm text-neutral-500">
            <time dateTime={post.publishedAt.toISOString()}>{formatDate(post.publishedAt)}</time>
          </p>
        )}
        <PostText
          body={post.body}
          className="mt-6 space-y-4 [&_a]:underline [&_h2]:text-2xl [&_h2]:font-bold [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6"
        />
        {post.credits && (
          <p className="mt-8 border-t pt-3 text-sm text-neutral-500">{post.credits}</p>
        )}
      </article>
      <KeepReading post={post} />
      <CountVisit post={post.id} />
    </WithSideColumn>
  )
}
