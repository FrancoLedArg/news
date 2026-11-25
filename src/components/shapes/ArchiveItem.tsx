import {
  authorName,
  byline,
  CardTitle,
  categoryName,
  h,
  Label,
  Photo,
  type ShapePost,
} from './parts'

const formatDate = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'long',
  timeZone: 'America/Argentina/Buenos_Aires',
}).format

/** An older post in "Del archivo" and on "Más notas": a square photo, label, headline, author and date. */
export function ArchiveItem({ post, className = '' }: { post: ShapePost; className?: string }) {
  const author = authorName(post)
  return (
    <article className={`group relative flex gap-4 border-b-2 border-ink py-5 ${className}`}>
      <Photo post={post} size="square" decorative className="aspect-square w-24 shrink-0 lg:w-28" />
      <div className="flex min-w-0 flex-col">
        <Label>{categoryName(post)}</Label>
        <CardTitle post={post} className={`mt-2 ${h.small}`}>
          <span className="sweep-band">{post.title}</span>
        </CardTitle>
        <p className={`mt-2 ${byline}`}>
          {author && `${author} · `}
          {post.publishedAt && (
            <time dateTime={post.publishedAt}>{formatDate(new Date(post.publishedAt))}</time>
          )}
        </p>
      </div>
    </article>
  )
}
