import { SectionTab } from '@/components/SectionTab'
import { ThirdCards } from '@/components/ThirdCard'
import { keepReadingPosts } from '@/utils/db/posts'

/**
 * "Seguí leyendo" under a post (#91): the 3 newest posts of its main category, filled from any category, never the
 * post itself. Three third-width cards across; rows with a small photo on a phone.
 */
export async function KeepReading({
  post,
}: {
  post: { id: number; categories: { id: number }[] }
}) {
  const posts = await keepReadingPosts({ id: post.id, mainCategoryId: post.categories[0]?.id })
  if (posts.length === 0) return null
  return (
    <section className="mt-16 @container">
      <SectionTab className="mb-6">Seguí leyendo</SectionTab>
      <ThirdCards posts={posts} as="h3" />
    </section>
  )
}
