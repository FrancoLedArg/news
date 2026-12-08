import { CardHeadline } from '@/components/CardHeadline'
import { CardTags } from '@/components/CardTags'
import { Photo } from '@/components/Photo'
import { imageUrl } from '@/utils/db/images'
import type { ListPost } from '@/utils/db/posts'

/** A half-width card (#91 step 2): photo, category and age, headline, summary. */
export function HalfCard({ post }: { post: ListPost }) {
  return (
    <article className="group relative grid content-start gap-3">
      <Photo src={post.cover && imageUrl(post.cover)} alt={post.cover?.alt ?? ''} />
      <CardTags category={post.category} published={post.publishedAt} />
      <CardHeadline post={post} className="text-half" />
      {post.summary && <p className="text-summary text-pretty text-text">{post.summary}</p>}
    </article>
  )
}
