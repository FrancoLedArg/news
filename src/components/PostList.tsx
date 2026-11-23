import config from '@payload-config'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload, type Where } from 'payload'

import { asImage, UploadedImage } from '@/components/UploadedImage'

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

  const where: Where = { _status: { equals: 'published' } }
  if (categoryId) where.categories = { in: [categoryId] }

  const payload = await getPayload({ config })
  const { docs, hasNextPage } = await payload.find({
    collection: 'posts',
    where,
    sort: ['-publishedAt', '-id'],
    limit: perPage,
    page: pageNumber,
    depth: 1,
    select: { title: true, summary: true, slug: true, coverImage: true },
  })
  if (docs.length === 0 && pageNumber > 1) notFound()

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold">{heading}</h1>
      {docs.length === 0 && <p className="mt-6">Todavía no hay notas.</p>}
      <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {docs.map((post, i) => {
          const cover = asImage(post.coverImage)
          return (
            <article key={post.id}>
              <Link href={`/nota/${post.slug}`} className="block hover:underline">
                {cover && (
                  <UploadedImage
                    image={cover}
                    size="card"
                    loading={i < 3 ? undefined : 'lazy'}
                    className="aspect-video w-full object-cover"
                  />
                )}
                <h2 className="mt-3 text-xl font-bold">{post.title}</h2>
              </Link>
              <p className="mt-2 text-neutral-700">{post.summary}</p>
            </article>
          )
        })}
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
