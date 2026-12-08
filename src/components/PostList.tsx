import Link from 'next/link'
import { notFound } from 'next/navigation'

import { UploadedImage } from '@/components/UploadedImage'
import { livePostsPage } from '@/utils/db/posts'

const perPage = 20

type Props = {
  heading: string
  /** The list's address without the page part: '' for the Home page. */
  basePath: string
  /** The page number from the address. */
  page: string
  categoryId?: number
}

/** A page of published posts, newest first, with a "Más notas" link to the next page. */
export async function PostList({ heading, basePath, page, categoryId }: Props) {
  const pageNumber = Number(page)
  if (!Number.isInteger(pageNumber) || pageNumber < 1) notFound()

  const { posts, hasNextPage } = await livePostsPage({ page: pageNumber, perPage, categoryId })
  if (posts.length === 0 && pageNumber > 1) notFound()

  return (
    <div>
      <h1 className="text-3xl font-bold">{heading}</h1>
      {posts.length === 0 && <p className="mt-6">Todavía no hay notas.</p>}
      <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post, i) => (
          <article key={post.id}>
            <Link href={`/nota/${post.slug}`} className="block hover:underline">
              {post.cover && (
                <UploadedImage
                  image={post.cover}
                  loading={i < 3 ? undefined : 'lazy'}
                  className="aspect-video w-full object-cover"
                />
              )}
              <h2 className="mt-3 text-xl font-bold">{post.title}</h2>
            </Link>
            <p className="mt-2 text-neutral-700">{post.summary}</p>
          </article>
        ))}
      </div>
      {hasNextPage && (
        <p className="mt-10 text-center">
          <Link href={`${basePath}/pagina/${pageNumber + 1}`} className="underline">
            Más notas
          </Link>
        </p>
      )}
    </div>
  )
}
