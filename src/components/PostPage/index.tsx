import Link from 'next/link'

import { AgeLabel } from '@/components/AgeLabel'
import { Caption } from '@/components/Caption'
import { CountVisit } from '@/components/CountVisit'
import { KeepReading } from '@/components/KeepReading'
import { Photo } from '@/components/Photo'
import { PostText } from '@/components/PostText'
import { WithSideColumn } from '@/components/WithSideColumn'
import { env } from '@/config/env'
import type { Image } from '@/utils/db/images'
import { imageUrl } from '@/utils/db/images'
import { readingMinutes } from '@/utils/readingMinutes'

import { AuthorBox } from './AuthorBox'
import { PostEnd } from './PostEnd'
import { ShareStrip } from './ShareStrip'
import { timeZone } from '@/utils/argentinaTime'

/** What the page shows: `livePost` on the site, `previewPost` in the admin's Vista previa. */
export type PagePost = {
  id: number
  title: string | null
  summary: string | null
  slug: string | null
  publishedAt: Date | null
  body: unknown
  credits: string | null
  coverCaption: string | null
  photoCredit: string | null
  cover: Image | null
  author: { name: string } | null
  categories: { id: number; name: string; slug: string }[]
}

const formatDate = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'long',
  timeZone,
}).format

/**
 * A post (#92, option A): the centered top with the photo across the page, the text, the end, the side column.
 * The site's post page and the admin's Vista previa (#108) both draw it; only the site counts the visit.
 */
export function PostPage({ post, countVisit = true }: { post: PagePost; countVisit?: boolean }) {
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
          {post.author && <AuthorBox name={post.author.name} />}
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
            author={post.author?.name}
            credits={post.credits}
            categories={post.categories}
          />
          {/* In the news column, so on phones the side column comes after it (#92). */}
          <KeepReading post={post} />
        </div>
      </WithSideColumn>
      {countVisit && <CountVisit post={post.id} />}
    </article>
  )
}
