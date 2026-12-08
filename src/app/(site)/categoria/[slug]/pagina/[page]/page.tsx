import { notFound, permanentRedirect } from 'next/navigation'

import { CountVisit } from '@/components/CountVisit'
import { PostList } from '@/components/PostList'
import { WithSideColumn } from '@/components/WithSideColumn'
import { categoryByOldSlug, categoryBySlug } from '@/utils/db/categories'

// Also serves /categoria/<slug>: next.config.ts rewrites it to page 1.
// No pages at build time: each renders on its first visit, then stays cached until a save refreshes it (ADR 0003).
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ slug: string; page: string }> }

export default async function CategoryPage({ params }: Props) {
  const { slug, page } = await params
  const category = await categoryBySlug(slug)
  if (!category) {
    // A renamed category's old address keeps working: old shared links live for years.
    const renamed = await categoryByOldSlug(slug)
    if (!renamed) notFound()
    permanentRedirect(`/categoria/${renamed.slug}${page === '1' ? '' : `/pagina/${page}`}`)
  }

  return (
    <WithSideColumn>
      <PostList
        heading={category.name}
        basePath={`/categoria/${slug}`}
        page={page}
        categoryId={category.id}
      />
      <CountVisit />
    </WithSideColumn>
  )
}
