import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { ThirdCards } from '@/components/ThirdCard'
import { livePostsPage } from '@/utils/db/posts'

import { FirstCard } from './FirstCard'
import { HalfCard } from './HalfCard'
import { pageCount, perPage } from './paging'
import { Pager } from './Pager'
import { placePosts } from './placePosts'
import { RowCard } from './RowCard'

/**
 * Reads one page of Home or of a category from the page number in the address. A page that isn't a number, or is
 * past the last one, is a 404; an empty list still has its page 1.
 */
export async function readListPage(page: string, categoryId?: number) {
  const current = Number(page)
  if (!Number.isInteger(current) || current < 1) notFound()
  const { posts, total } = await livePostsPage({ page: current, perPage, categoryId })
  const last = pageCount(total)
  if (current > last) notFound()
  return { posts, current, last }
}

type Props = Awaited<ReturnType<typeof readListPage>> & {
  /** The list's address without the page part: '' for Home. */
  basePath: string
  /** Above the posts: Home's "Lo último" tab. */
  heading?: ReactNode
  /** Shown instead of the posts when there are none. */
  empty: ReactNode
}

/**
 * The one list of Home and the category pages (#91, #94), newest first. Page 1 in steps (the first post, 2 halves,
 * 3 thirds, rows); later pages are rows, 2 across. Page numbers under the posts when there is more than one page.
 */
export function PostList({ posts, current, last, basePath, heading, empty }: Props) {
  const { first, halves, thirds, rows } = placePosts(posts, current)
  return (
    <div className="@container">
      {heading}
      {posts.length === 0 ? (
        empty
      ) : (
        <div className="grid gap-10 [&>*+*]:border-t [&>*+*]:border-rule [&>*+*]:pt-7">
          {first && <FirstCard post={first} />}
          {halves.length > 0 && (
            <div className="grid gap-x-8 gap-y-7 @min-[600px]:grid-cols-2">
              {halves.map((post) => (
                <HalfCard key={post.id} post={post} />
              ))}
            </div>
          )}
          {/* A wrapper each: the step's line on top, then the list's own line (as the prototype draws). */}
          {thirds.length > 0 && (
            <div>
              <ThirdCards posts={thirds} />
            </div>
          )}
          {rows.length > 0 && (
            <div>
              <div className="grid gap-x-8 border-t border-rule @min-[600px]:grid-cols-2">
                {rows.map((post) => (
                  <RowCard key={post.id} post={post} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {last > 1 && <Pager basePath={basePath} current={current} last={last} />}
    </div>
  )
}
