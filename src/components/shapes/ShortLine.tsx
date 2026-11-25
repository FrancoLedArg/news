import { CardTitle, categoryName, h, Label, Meta, type ShapePost } from './parts'

/** A short line at the foot of the wall: label, headline and meta, no photo. */
export function ShortLine({ post, className = '' }: { post: ShapePost; className?: string }) {
  return (
    <article className={`group relative flex flex-1 flex-col bg-paper p-5 lg:p-6 ${className}`}>
      <Label>{categoryName(post)}</Label>
      <CardTitle post={post} className={`mt-3 text-balance ${h.small}`}>
        <span className="sweep-band">{post.title}</span>
      </CardTitle>
      <Meta post={post} />
    </article>
  )
}
