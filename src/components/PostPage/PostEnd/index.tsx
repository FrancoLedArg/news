import Link from 'next/link'
import { Fragment } from 'react'

import { AuthorBox } from '../AuthorBox'
import { ShareStrip } from '../ShareStrip'

const row = 'flex flex-wrap items-center py-[18px]'

/**
 * The end of a post (#92, end 1a): one block under a 3px ink line, in three rows split by thin lines: the author and
 * the credits, "Temas" with the post's categories, and the share strip.
 */
export function PostEnd({
  post,
  url,
  title,
  author,
  credits,
  categories,
}: {
  post: number
  url: string
  title: string
  author?: string
  credits?: string | null
  categories: { id: number; name: string; slug: string }[]
}) {
  return (
    <footer className="mt-10 border-t-3 border-ink [&>*+*]:border-t [&>*+*]:border-rule">
      {(author || credits) && (
        <div className="grid justify-items-start gap-2 py-[18px]">
          {author && <AuthorBox name={author} />}
          {credits && <p className="text-meta text-muted">{credits}</p>}
        </div>
      )}
      {categories.length > 0 && (
        <div className={`${row} justify-start gap-x-5 gap-y-2.5`}>
          <span className="label text-tab text-ink">Temas</span>
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-muted">
            {categories.map((category, i) => (
              <Fragment key={category.id}>
                {i > 0 && <span aria-hidden>·</span>}
                <Link
                  href={`/categoria/${category.slug}`}
                  className="group label text-tab text-ink"
                >
                  <span className="sweep">{category.name}</span>
                </Link>
              </Fragment>
            ))}
          </span>
        </div>
      )}
      <ShareStrip post={post} url={url} title={title} className="border-b border-rule py-[18px]" />
    </footer>
  )
}
