import type { ShapePost } from '@/components/shapes/parts'
import { SmallCard } from '@/components/shapes/SmallCard'

/** "Más para leer" under a post: up to 3 small cards in a ruled row. */
export function MoreToRead({ posts }: { posts: ShapePost[] }) {
  if (posts.length === 0) return null
  return (
    <section
      aria-labelledby="mas"
      className="mx-auto max-w-page px-4 pt-16 pb-16 sm:px-6 lg:px-8 lg:pt-20 lg:pb-28"
    >
      <h2
        id="mas"
        className="border-b-[6px] border-ink pb-3 text-[40px] leading-[0.95] tracking-[-0.035em] lg:text-[64px]"
      >
        Más para <mark className="marker">leer</mark>
      </h2>
      <ul className="mt-[2px] grid gap-[2px] border-2 border-t-0 border-ink bg-ink md:grid-cols-3">
        {posts.map((post) => (
          <li key={post.slug}>
            <SmallCard post={post} className="h-full" />
          </li>
        ))}
      </ul>
    </section>
  )
}
