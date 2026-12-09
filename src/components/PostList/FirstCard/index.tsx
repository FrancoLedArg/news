import { CardHeadline } from '@/components/CardHeadline'
import { CardMeta } from '@/components/CardMeta'
import { Photo } from '@/components/Photo'
import type { ListPost } from '@/utils/db/posts'

/**
 * The newest post (#91 step 1, version 1): the headline across the full width, then the photo (7 of 12 columns)
 * beside the summary and author (5 of 12).
 */
export function FirstCard({ post }: { post: ListPost }) {
  return (
    <article className="group relative grid gap-4">
      <CardMeta category={post.category} published={post.publishedAt} />
      <CardHeadline post={post} className="text-lead" />
      <div className="grid gap-x-7 gap-y-4 @min-[600px]:mt-1.5 @min-[600px]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] @min-[600px]:items-start">
        <Photo image={post.cover} />
        <div className="grid gap-3">
          <p className="text-summary text-pretty text-text">{post.summary}</p>
          {post.author && <p className="text-meta text-muted">Por {post.author}</p>}
        </div>
      </div>
    </article>
  )
}
