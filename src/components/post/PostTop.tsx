import { Marked } from '@/components/Marked'
import { asImage, focalPoint, UploadedImage } from '@/components/UploadedImage'
import type { Post } from '@/payload-types'

type Props = {
  post: Pick<
    Post,
    | 'title'
    | 'highlight'
    | 'summary'
    | 'coverImage'
    | 'coverCaption'
    | 'categories'
    | 'author'
    | 'publishedAt'
    | 'readingTime'
  >
}

const formatDate = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'long',
  timeZone: 'America/Argentina/Buenos_Aires',
}).format

const dot = <span aria-hidden="true" className="h-1.5 w-1.5 bg-hot" />

/**
 * The top of the post page (round 3, React Bits Pro blog-13): the photo at its focal point (4/5 on phones, 2/1 on
 * tablets, 21/9 on desktop), the main category, the title with its highlighted words, the summary and the byline.
 * Takes only the post, so the admin preview can draw it too.
 */
export function PostTop({ post }: Props) {
  const cover = asImage(post.coverImage)
  const main = post.categories?.[0]
  const category = typeof main === 'object' ? main?.name : undefined
  const author = typeof post.author === 'object' ? post.author?.name : undefined
  const minutes = post.readingTime

  return (
    <>
      <figure className="photocopy aspect-4/5 w-full sm:aspect-2/1 lg:aspect-21/9">
        {cover && (
          <UploadedImage
            image={cover}
            size="full"
            className="absolute inset-0 h-full w-full object-cover"
            style={focalPoint(cover)}
          />
        )}
        {post.coverCaption && <figcaption className="sr-only">{post.coverCaption}</figcaption>}
      </figure>

      <div className="mx-auto w-full max-w-page px-4 sm:px-6 lg:px-8">
        <header className="relative -mt-14 max-w-[1120px] bg-paper pt-6 sm:-mt-24 sm:pr-10 lg:-mt-40 lg:pt-10 lg:pr-16">
          {category && (
            <span className="sticker absolute -top-5 left-0 text-[20px] sm:-top-6 sm:text-[22px]">
              {category}
            </span>
          )}
          <h1 className="mt-6 text-[40px] leading-[0.98] tracking-[-0.035em] text-balance sm:text-[60px] lg:text-[76px] xl:text-headline-xl">
            <Marked text={post.title} mark={post.highlight ?? undefined} />
          </h1>
          {post.summary && (
            <p className="mt-6 max-w-176 text-[20px] leading-[1.45] text-pretty text-ink/85 lg:text-[24px]">
              {post.summary}
            </p>
          )}
          <p className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-y-2 border-ink py-3.5 text-[15px]">
            {author && (
              <span>
                Por <strong className="font-semibold">{author}</strong>
              </span>
            )}
            {author && post.publishedAt && dot}
            {post.publishedAt && (
              <time dateTime={post.publishedAt}>{formatDate(new Date(post.publishedAt))}</time>
            )}
            {minutes && (author || post.publishedAt) && dot}
            {minutes && (
              <span>
                {minutes} {minutes === 1 ? 'minuto' : 'minutos'} de lectura
              </span>
            )}
          </p>
        </header>
      </div>
    </>
  )
}
