import Link from 'next/link'

import { AgeLabel } from '@/components/AgeLabel'
import { WidgetCard } from '@/components/WidgetCard'
import { mostReadPosts } from '@/utils/db/readerCounts'
import { widgetNames } from '@/utils/blockInput'

/**
 * Más leídas, design A (#93): the 5 most read posts of the last 7 days, numbered, each with its category and age.
 * Fewer when fewer were read. Titles are cut at 3 lines.
 */
export async function MostReadWidget() {
  const posts = await mostReadPosts(new Date())
  return (
    <WidgetCard title={widgetNames.mostRead}>
      <p className="-mt-1 mb-0.5 text-meta text-muted">De los últimos 7 días</p>
      {posts.length > 0 ? (
        <ol>
          {posts.map((post, i) => (
            <li
              key={post.id}
              className="group grid grid-cols-[34px_minmax(0,1fr)] gap-2.5 border-b border-rule py-[9px] last:border-b-0"
            >
              <span aria-hidden className="headline text-most-number leading-[.82]">
                {i + 1}
              </span>
              <div>
                <h3 className="headline line-clamp-3 text-most">
                  <Link href={`/nota/${post.slug}`}>
                    <span className="sweep">{post.title}</span>
                  </Link>
                </h3>
                <p className="mt-[5px] flex flex-wrap items-center gap-x-1.5 leading-none">
                  {post.category && <span className="label text-ink">{post.category}</span>}
                  {post.category && post.publishedAt && (
                    <span aria-hidden className="text-meta text-muted">
                      ·
                    </span>
                  )}
                  {post.publishedAt && <AgeLabel published={post.publishedAt} />}
                </p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-table text-ink">Todavía no hay notas leídas esta semana.</p>
      )}
    </WidgetCard>
  )
}
