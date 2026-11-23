import config from '@payload-config'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { PostList } from '@/components/PostList'

// Also serves /categoria/<slug>: next.config.ts rewrites it to page 1.
// No pages at build time: each renders on its first visit, then stays cached until a save refreshes it (ADR 0003).
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ slug: string; page: string }> }

export default async function CategoryPage({ params }: Props) {
  const { slug, page } = await params
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'categories',
    where: { slug: { equals: slug } },
    limit: 1,
  })
  const category = docs[0]
  if (!category) notFound()

  return (
    <PostList
      heading={category.name}
      basePath={`/categoria/${slug}`}
      page={page}
      categoryId={category.id}
    />
  )
}
