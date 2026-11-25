import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useId } from 'react'

import { Marked } from '@/components/Marked'
import { asImage, UploadedImage } from '@/components/UploadedImage'

import { authorName, byline, categoryName, focus, postHref, type ShapePost } from './parts'

/**
 * The cover (la tapa): the newest post across the full width. The whole photo sits on its focus point, with the
 * category sticker, the title with its highlighted words, and a box with the summary, author and reading time.
 * `level` 2 when the page has its own title (a category page).
 */
export function Cover({ post, level = 1 }: { post: ShapePost; level?: 1 | 2 }) {
  const id = useId()
  const Heading = level === 1 ? 'h1' : 'h2'
  const href = postHref(post)
  const author = authorName(post)
  const image = asImage(post.coverImage)
  return (
    <section aria-labelledby={id} className="group relative">
      <div className="photocopy min-h-[calc(100svh-10rem)] md:min-h-[640px] lg:min-h-[calc(100svh-8rem)]">
        {image && (
          <UploadedImage
            image={image}
            size="full"
            fetchPriority="high"
            style={{ objectPosition: focus(image) }}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="relative z-10 mx-auto flex min-h-[inherit] max-w-page flex-col items-start justify-end px-4 pb-6 sm:px-6 lg:px-8 lg:pr-[400px] lg:pb-14">
          <span className="sticker relative z-10 mb-2 ml-2 text-[22px] sm:text-[30px] lg:text-[36px]">
            {categoryName(post)}
          </span>
          <Heading
            id={id}
            className="font-display text-[37px] leading-[1.17] tracking-[-0.03em] text-balance sm:text-[60px] lg:text-[76px] lg:leading-[1.12] xl:text-[84px] xl:leading-[1.1]"
          >
            <Link href={href} className="focus-visible:outline-none">
              <span className="sweep-strip px-2 lg:px-3">
                <Marked text={post.title ?? ''} mark={post.highlight ?? undefined} />
              </span>
            </Link>
          </Heading>
        </div>
      </div>

      <div className="border-b-2 border-ink bg-paper px-4 py-6 sm:px-6 lg:absolute lg:right-[max(2rem,calc((100vw-1400px)/2+2rem))] lg:bottom-14 lg:z-10 lg:w-[340px] lg:border-2 lg:p-6 lg:shadow-[8px_8px_0_var(--hot)]">
        <p className="text-[19px] leading-[1.5] text-pretty">{post.summary}</p>
        <p className={`mt-4 ${byline}`}>
          {author && (
            <>
              Por <strong className="font-semibold text-ink">{author}</strong> ·{' '}
            </>
          )}
          {post.readingTime} min
        </p>
        <Link
          href={href}
          className="group/btn rotulo mt-5 inline-flex h-12 items-center gap-3 bg-ink px-5 text-[12px] text-paper transition-colors duration-200 hover:bg-hot hover:text-ink focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-hot"
        >
          Leer la nota
          <ArrowRight
            className="h-4 w-4 transition-transform duration-300 ease-out group-hover/btn:translate-x-1 motion-reduce:transition-none"
            strokeWidth={2.5}
            aria-hidden="true"
          />
        </Link>
      </div>
    </section>
  )
}
