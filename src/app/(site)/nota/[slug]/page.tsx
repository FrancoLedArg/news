import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { AgeLabel } from '@/components/AgeLabel'
import { Caption } from '@/components/Caption'
import { CountVisit } from '@/components/CountVisit'
import { KeepReading } from '@/components/KeepReading'
import { Photo } from '@/components/Photo'
import { PostText } from '@/components/PostText'
import { WithSideColumn } from '@/components/WithSideColumn'
import { env } from '@/config/env'
import { imageUrl } from '@/utils/db/images'
import { livePost } from '@/utils/db/posts'
import { readingMinutes } from '@/utils/readingMinutes'

import { PostEnd } from './PostEnd'
import { ShareStrip } from './ShareStrip'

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

/** A post (#92, option A): the centered top with the photo across the page, the text, the end, the side column. */
export default async function PostPage({ params }: Props) {
  const post = await findPost((await params).slug)
  if (!post) notFound()

  const title = post.title ?? ''
  const url = new URL(`/nota/${post.slug}`, env.SITE_URL).href
  const [category] = post.categories

  return (
    <article>
      <header className="page grid justify-items-center gap-4 pt-7 text-center">
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5">
          {category && (
            <Link href={`/categoria/${category.slug}`} className="label text-ink">
              {category.name}
            </Link>
          )}
          {post.publishedAt && <AgeLabel published={post.publishedAt} />}
        </div>
        <h1 className="headline max-w-[1000px] text-title">{title}</h1>
        <p className="max-w-[62ch] text-dek leading-[1.4] font-medium text-pretty text-text">
          {post.summary}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-meta text-muted">
          {/* shortcut: no "Por <autor>" ink box (bg-ink px-[9px] pt-1.5 pb-[5px] font-semibold text-paper) until
              posts have an author (staff, #174); add it here and in PostEnd's first row then. */}
          <span>
            {post.publishedAt && (
              <time dateTime={post.publishedAt.toISOString()}>
                {formatDate(post.publishedAt)} ·{' '}
              </time>
            )}
            {readingMinutes(post.body)} min de lectura
          </span>
        </div>
        <ShareStrip
          post={post.id}
          url={url}
          title={title}
          className="mt-5 w-full max-w-[760px] border-t-3 border-b border-ink border-b-rule py-3 max-[599px]:justify-center"
        />
        {post.cover && (
          <figure className="mt-3 grid w-full gap-2.5 text-left">
            {/* As wide as the page, text plus side column (#92); the one uploaded file is 1200px wide (#168). */}
            <Photo
              src={imageUrl(post.cover)}
              alt={post.cover.alt}
              width={post.cover.width}
              height={post.cover.height}
              fetchPriority="high"
            />
            <Caption caption={post.coverCaption} credit={post.photoCredit} />
          </figure>
        )}
      </header>
      <WithSideColumn sticky>
        <div className="pt-10">
          <PostText body={post.body} />
          <PostEnd
            post={post.id}
            url={url}
            title={title}
            credits={post.credits}
            categories={post.categories}
          />
          {/* In the news column, so on phones the side column comes after it (#92). */}
          <KeepReading post={post} />
        </div>
      </WithSideColumn>
      <CountVisit post={post.id} />
    </article>
  )
}
