import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'

import { CountVisit } from '@/components/CountVisit'
import { PostList, readListPage } from '@/components/PostList'
import { WithSideColumn } from '@/components/WithSideColumn'
import { categoryByOldSlug, categoryBySlug } from '@/utils/db/categories'

// Also serves /categoria/<slug>: next.config.ts rewrites it to page 1.
// No pages at build time: each renders on its first visit, then stays cached until a save refreshes it (ADR 0003).
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ slug: string; page: string }> }

// The page and its metadata need the same category; cache() reads it once per render.
const findCategory = cache(categoryBySlug)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await findCategory((await params).slug)
  if (!category) return {}
  return { title: category.name, description: category.description ?? undefined }
}

export default async function CategoryPage({ params }: Props) {
  const { slug, page } = await params
  const category = await findCategory(slug)
  if (!category) {
    // A renamed category's old address keeps working: old shared links live for years.
    const renamed = await categoryByOldSlug(slug)
    if (!renamed) notFound()
    permanentRedirect(`/categoria/${renamed.slug}${page === '1' ? '' : `/pagina/${page}`}`)
  }
  const list = await readListPage(page, category.id)
  const basePath = `/categoria/${slug}`

  return (
    <>
      {/* The name and its line run across the page, over the posts and the side column (#94). */}
      <div className="page">
        <header className="mb-6 grid gap-3 border-b-3 border-ink pt-3 pb-5 min-[900px]:mb-7">
          <h1 className="headline text-title">
            {list.current > 1 ? (
              <Link href={basePath} className="decoration-3 underline-offset-[6px] hover:underline">
                {category.name}
              </Link>
            ) : (
              category.name
            )}
          </h1>
          {category.description && (
            <p className="max-w-[60ch] text-body text-text">{category.description}</p>
          )}
          {list.current > 1 && (
            <p>
              <span className="label inline-block bg-ink px-[7px] pt-[5px] pb-1 text-paper">
                Página {list.current} de {list.last}
              </span>
            </p>
          )}
        </header>
      </div>
      <WithSideColumn>
        <PostList
          {...list}
          basePath={basePath}
          empty={
            <div className="grid justify-items-start gap-5 pt-2 pb-6">
              <p className="text-body text-text">Todavía no hay notas en {category.name}.</p>
              <Link href="/" className="btn">
                Ver lo último
              </Link>
            </div>
          }
        />
        <CountVisit />
      </WithSideColumn>
    </>
  )
}
