import config from '@payload-config'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload, type Where } from 'payload'

import { Banner } from '@/components/Banner'
import { ArchiveItem } from '@/components/shapes/ArchiveItem'
import { Cover } from '@/components/shapes/Cover'
import { Lead } from '@/components/shapes/Lead'
import { Pasted } from '@/components/shapes/Pasted'
import type { ShapePost } from '@/components/shapes/parts'
import { Portrait } from '@/components/shapes/Portrait'
import { Poster } from '@/components/shapes/Poster'
import { ShortLine } from '@/components/shapes/ShortLine'
import { SmallCard } from '@/components/shapes/SmallCard'
import { WithSideColumn } from '@/components/WithSideColumn'
import { firstPageSize, placePosts } from '@/lib/placePosts'

type Props = {
  /** The page's own title: the category's name. None on Home, whose title is the cover's. */
  heading?: string
  /** The list's address without the page part: '' for the Home page. */
  basePath: string
  /** The page number from the address. */
  page: string
  categoryId?: number
}

const sectionTitle = 'border-b-[6px] border-ink pb-3 font-display leading-[0.95]'

/**
 * Home or a category page in round 3's look (#66), placed by date alone (#68). Page 1: the newest post on the
 * cover, the banner, then "Lo último" and "Del archivo" beside the side column. Later pages ("Más notas"): older
 * posts in the archive shape. Every page holds the same number of posts.
 */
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
    limit: firstPageSize,
    page: pageNumber,
    depth: 1,
    select: {
      title: true,
      highlight: true,
      summary: true,
      slug: true,
      coverImage: true,
      categories: true,
      author: true,
      readingTime: true,
      publishedAt: true,
    },
    populate: { categories: { name: true }, staff: { name: true } },
  })
  if (docs.length === 0 && pageNumber > 1) notFound()

  const more = hasNextPage && (
    <p className="mt-12">
      <Link
        href={`${basePath}/pagina/${pageNumber + 1}`}
        className="rotulo inline-flex h-12 items-center bg-ink px-5 text-[12px] text-paper transition-colors duration-200 hover:bg-hot hover:text-ink"
      >
        Más notas
      </Link>
    </p>
  )
  const title = (text: string) => (
    <div className="mx-auto max-w-page px-4 pt-10 sm:px-6 lg:px-8 lg:pt-14">
      <h1 className={`${sectionTitle} text-[40px] tracking-[-0.035em] lg:text-[64px]`}>{text}</h1>
    </div>
  )

  if (pageNumber > 1)
    return (
      <>
        <Banner />
        {title(heading ?? 'Más notas')}
        <WithSideColumn>
          <Archive posts={docs} />
          {more}
        </WithSideColumn>
      </>
    )

  const { cover, wall, archive } = placePosts(docs)
  return (
    <>
      {heading && title(heading)}
      {cover && <Cover post={cover} level={heading ? 2 : 1} />}
      <Banner />
      <WithSideColumn>
        {!cover && (heading ? <p>Todavía no hay notas.</p> : <h1>Todavía no hay notas.</h1>)}
        {wall.length > 0 && <Wall posts={wall} />}
        {archive.length > 0 && (
          <section aria-labelledby="archivo" className="mt-16 lg:mt-20">
            <h2
              id="archivo"
              className={`${sectionTitle} text-[34px] tracking-[-0.03em] lg:text-[48px]`}
            >
              Del archivo
            </h2>
            <Archive posts={archive} />
          </section>
        )}
        {more}
      </WithSideColumn>
    </>
  )
}

/**
 * The newest posts after the cover, as a wall with a planned shape for each count (placePosts). Rows always fill
 * the 12 columns, so a slow week still looks finished: 3 posts = lead + portrait + pasted; 7 adds two posters and
 * two photo cards; 11 adds four short lines.
 */
function Wall({ posts }: { posts: ShapePost[] }) {
  const [lead, second, third, fourth, fifth, sixth, seventh, ...short] = posts
  return (
    <section aria-labelledby="ultimo">
      <h2 id="ultimo" className={`${sectionTitle} text-[40px] tracking-[-0.035em] lg:text-[64px]`}>
        Lo <mark className="marker">último</mark>
      </h2>

      <div className="mt-[2px] grid grid-cols-1 gap-[2px] border-2 border-t-0 border-ink bg-ink md:grid-cols-2 lg:grid-cols-12">
        <Lead
          post={lead}
          className={`md:col-span-2 ${second ? 'lg:col-span-8' : 'lg:col-span-12'}`}
        />
        {second && (
          <Portrait
            post={second}
            className={third ? 'lg:col-span-4' : 'md:col-span-2 lg:col-span-4'}
          />
        )}

        {posts.length <= 3 && third && (
          <Pasted post={third} className="md:col-span-1 lg:col-span-12" />
        )}

        {posts.length > 3 && (
          <>
            <Poster post={fourth} tone="hot" className="lg:col-span-4" />
            <Pasted post={third} className="md:col-span-2 lg:col-span-8" />
            <SmallCard post={fifth} className="lg:col-span-4" />
            <Poster post={sixth} tone="ink" className="lg:col-span-4" />
            <SmallCard post={seventh} className="md:col-span-2 lg:col-span-4" />
          </>
        )}

        {short.length > 0 && (
          <ul className="grid divide-y-2 divide-ink bg-paper md:col-span-2 md:grid-cols-2 md:divide-y-0 lg:col-span-12 lg:grid-cols-4 lg:divide-x-2">
            {short.map((post, i) => (
              <li
                key={post.slug}
                className={`flex ${i % 2 === 1 ? 'md:border-l-2 md:border-ink lg:border-l-0' : ''} ${i > 1 ? 'md:border-t-2 md:border-ink lg:border-t-0' : ''}`}
              >
                <ShortLine post={post} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

/** Older posts: a plain list, so the column beside the ads never runs out on a slow week. */
function Archive({ posts }: { posts: ShapePost[] }) {
  return (
    <ul className="grid md:grid-cols-2 md:gap-x-10">
      {posts.map((post) => (
        <li key={post.slug}>
          <ArchiveItem post={post} />
        </li>
      ))}
    </ul>
  )
}
