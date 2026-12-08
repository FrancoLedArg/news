import { CardHeadline } from '@/components/CardHeadline'
import { CardTags } from '@/components/CardTags'
import { Photo } from '@/components/Photo'
import { imageUrl } from '@/utils/db/images'
import type { ListPost } from '@/utils/db/posts'

type Props = {
  post: ListPost
  /** The headline's level: h3 under a section's own heading ("Seguí leyendo"). */
  as?: 'h2' | 'h3'
}

/**
 * A third-width card (#91 step 3): photo, category and age, headline, no summary. In a narrow list (an
 * `@container` under 600px, a phone) it becomes a row with a small photo on the right.
 */
export function ThirdCard({ post, as }: Props) {
  return (
    <article className="group relative grid content-start grid-cols-[minmax(0,1fr)_112px] gap-4 border-b border-rule py-4 @min-[600px]:grid-cols-1 @min-[600px]:gap-3 @min-[600px]:border-0 @min-[600px]:py-0">
      <Photo
        src={post.cover && imageUrl(post.cover)}
        alt={post.cover?.alt ?? ''}
        loading="lazy"
        className="order-2 @min-[600px]:order-none"
      />
      <div className="grid content-start gap-2 @min-[600px]:gap-3">
        <CardTags category={post.category} published={post.publishedAt} />
        <CardHeadline post={post} as={as} className="text-row @min-[600px]:text-card" />
      </div>
    </article>
  )
}

/** Three third-width cards across; rows one under the other in a narrow list. */
export function ThirdCards({ posts, as }: { posts: ListPost[]; as?: 'h2' | 'h3' }) {
  return (
    <div className="grid border-t border-rule @min-[600px]:grid-cols-3 @min-[600px]:gap-x-8 @min-[600px]:gap-y-7 @min-[600px]:border-0">
      {posts.map((post) => (
        <ThirdCard key={post.id} post={post} as={as} />
      ))}
    </div>
  )
}
