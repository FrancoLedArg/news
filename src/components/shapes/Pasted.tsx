import { CardTitle, categoryName, h, Label, Photo, type ShapePost } from './parts'

/** The whole cell is the photo; the headline is pasted on in paper strips. */
export function Pasted({ post, className = '' }: { post: ShapePost; className?: string }) {
  return (
    <article className={`group relative min-h-[420px] bg-ink lg:min-h-[500px] ${className}`}>
      <Photo post={post} size="full" className="absolute! inset-0" />
      <div className="absolute inset-x-0 bottom-0 z-10 p-5 lg:p-8">
        <Label on="ink" className="inline-flex! bg-ink px-2 py-1.5">
          {categoryName(post)}
        </Label>
        <CardTitle
          post={post}
          className={`mt-3 max-w-[20ch] ${h.second} leading-[1.22]! lg:leading-[1.2]!`}
        >
          <span className="sweep-strip px-2">{post.title}</span>
        </CardTitle>
      </div>
    </article>
  )
}
