import { CardHeadline } from '@/components/CardHeadline'
import { CardMeta } from '@/components/CardMeta'
import { Photo } from '@/components/Photo'
import type { ListPost } from '@/utils/db/posts'

/** A half-width card (#91 step 2): photo, category and age, headline, summary. */
export function HalfCard({ post }: { post: ListPost }) {
  return (
    <article className="group relative grid content-start gap-3">
      <Photo image={post.cover} />
      <CardMeta category={post.category} published={post.publishedAt} />
      <CardHeadline post={post} className="text-half" />
      {post.summary && <p className="text-summary text-pretty text-text">{post.summary}</p>}
    </article>
  )
}
