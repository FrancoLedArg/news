import Link from 'next/link'

import { asImage, UploadedImage } from '@/components/UploadedImage'
import type { Post } from '@/payload-types'

type Props = {
  post: Pick<Post, 'title' | 'slug' | 'coverImage' | 'categories' | 'author' | 'readingTime'>
}

/**
 * One "Más para leer" card (round 3): the 3/2 photo, the main category, the title and author · minutes. The whole
 * card is the link. Takes only the post, so the admin preview can draw it too.
 */
export function MoreCard({ post }: Props) {
  const cover = asImage(post.coverImage)
  const main = post.categories?.[0]
  const category = typeof main === 'object' ? main?.name : undefined
  const author = typeof post.author === 'object' ? post.author?.name : undefined
  const meta = [author, post.readingTime && `${post.readingTime} min`].filter(Boolean).join(' · ')
  return (
    <article className="group relative flex h-full flex-col bg-paper p-5 lg:p-6">
      <div className="photocopy aspect-3/2">
        {cover && (
          <UploadedImage
            image={cover}
            size="landscape"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
      </div>
      {category && (
        <p className="rotulo mt-5 flex items-center gap-2 text-[11px] text-ink">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 bg-hot" />
          {category}
        </p>
      )}
      <h3 className="mt-2 text-headline-sm leading-[1.06] text-balance">
        <Link href={`/nota/${post.slug}`} className="after:absolute after:inset-0 after:z-10">
          <span className="sweep-band">{post.title}</span>
        </Link>
      </h3>
      {meta && <p className="mt-auto pt-5 text-[13px] leading-snug text-ink/75">{meta}</p>}
    </article>
  )
}
