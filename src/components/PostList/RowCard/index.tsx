import { CardHeadline } from '@/components/CardHeadline'
import { CardTags } from '@/components/CardTags'
import { Photo } from '@/components/Photo'
import { imageUrl } from '@/utils/db/images'
import type { ListPost } from '@/utils/db/posts'

/** A row (#91 step 4, layout 10): category and age, headline, and a small photo on the right. */
export function RowCard({ post }: { post: ListPost }) {
  return (
    <article className="group relative grid grid-cols-[minmax(0,1fr)_112px] gap-4 border-b border-rule py-4 @min-[600px]:grid-cols-[minmax(0,1fr)_160px]">
      <div className="grid content-start gap-2">
        <CardTags category={post.category} published={post.publishedAt} />
        <CardHeadline post={post} className="text-row" />
      </div>
      {/* The headline already says what the small photo shows. */}
      <Photo src={post.cover && imageUrl(post.cover)} alt="" loading="lazy" />
    </article>
  )
}
