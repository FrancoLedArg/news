import config from '@payload-config'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import { cache, type ReactNode } from 'react'

import { Banner } from '@/components/Banner'
import { MoreToRead } from '@/components/post/MoreToRead'
import { PostText } from '@/components/post/PostText'
import { PostTop } from '@/components/post/PostTop'
import { Share } from '@/components/post/Share'
import { asImage } from '@/components/UploadedImage'
import { sideColumn } from '@/components/WithSideColumn'
import { morePosts } from '@/lib/morePosts'
import { layOutBody } from '@/lib/postBody'
import { isPreviewing } from '@/lib/preview'
import { siteUrl } from '@/lib/siteUrl'

// No posts at build time: each renders on its first visit, then stays cached until a save refreshes it (ADR 0003).
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ slug: string }> }

// The page and its metadata need the same post; cache() reads it once per render.
// In staff preview it reads the last saved version: a draft, or a published post's newer draft.
const findPost = cache(async (slug: string) => {
  const previewing = await isPreviewing()
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'posts',
    where: previewing
      ? { slug: { equals: slug } }
      : { slug: { equals: slug }, _status: { equals: 'published' } },
    draft: previewing,
    limit: 1,
    depth: 1,
    populate: { staff: { name: true }, categories: { name: true } },
  })
  return docs[0]
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await findPost((await params).slug)
  if (!post) return {}
  const preview = asImage(post.coverImage)?.sizes?.linkPreview
  return {
    title: post.title,
    description: post.summary,
    // What WhatsApp and Facebook show when the link is shared.
    openGraph: {
      type: 'article',
      title: post.title,
      description: post.summary ?? undefined,
      images: preview?.url
        ? [
            {
              url: preview.url,
              width: preview.width ?? undefined,
              height: preview.height ?? undefined,
            },
          ]
        : undefined,
    },
  }
}

const container = 'mx-auto w-full max-w-page px-4 sm:px-6 lg:px-8'
// Beside the text on desktop; on phones the side column waits until after "Más para leer".
const columns = 'lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-x-16'
// The body keeps a 65–75 character line.
const body = 'mx-auto min-w-0 max-w-[640px] lg:mx-0 lg:max-w-[680px]'

function Side({ items, sticky = false }: { items: ReactNode[]; sticky?: boolean }) {
  if (items.length === 0) return null
  return (
    <aside aria-label="Columna lateral" className="hidden lg:block">
      <ul className={`flex flex-col gap-8 ${sticky ? 'sticky top-8' : ''}`}>{items}</ul>
    </aside>
  )
}

/**
 * The post page in the round 3 look (React Bits Pro blog-13, #78): the top, the text with the banner placed in it,
 * the credits, "Terminaste. Pasala." and "Más para leer". The first side block sits beside the opening and the rest
 * beside the text; phones get one small ad mid-read and the others after "Más para leer".
 */
export default async function PostPage({ params }: Props) {
  const post = await findPost((await params).slug)
  if (!post) notFound()

  const payload = await getPayload({ config })
  const [{ blocks, draw }, more] = await Promise.all([sideColumn(), morePosts(payload, post)])
  const layout = layOutBody(post.body)
  const { intro, rest, midRead } = layout

  // Phones: the first 1-slot ad or promo goes mid-read.
  const mid =
    midRead === undefined ? -1 : blocks.findIndex((b) => b.type !== 'widget' && b.slots === 1)
  const [first, ...others] = blocks.map((b) => draw(b))
  const onPhones = blocks.filter((_, i) => i !== mid).map((b) => draw(b, 'bloque-celu'))

  return (
    <>
      {/* clip, not hidden: the turned quote may not scroll sideways, and the side column stays sticky. */}
      <article className="overflow-clip">
        <PostTop post={post} />
        <div className={container}>
          <div className={`mt-12 lg:mt-16 ${columns}`}>
            <div className={body}>
              <PostText nodes={intro} layout={layout} />
            </div>
            {first && <Side items={[first]} />}
          </div>
        </div>

        {/* The banner brings its own page-wide box. */}
        <div className="mt-8 empty:hidden lg:mt-10">
          <Banner />
        </div>

        <div className={container}>
          <div className={`mt-14 ${columns}`}>
            <div className={body}>
              <PostText nodes={mid < 0 ? rest : rest.slice(0, midRead)} layout={layout} />
              {mid >= 0 && (
                <>
                  <aside
                    aria-label="Publicidad"
                    className="mx-auto my-14 w-(--side-column) max-w-full lg:hidden"
                  >
                    <ul className="flex flex-col">{draw(blocks[mid], 'bloque-medio')}</ul>
                  </aside>
                  <PostText nodes={rest.slice(midRead)} layout={layout} />
                </>
              )}
              {post.credits && <p className="mt-10 text-[14px] text-ink/75">{post.credits}</p>}
              <Share title={post.title} url={new URL(`/nota/${post.slug}`, siteUrl).href} />
            </div>
            <Side items={others} sticky />
          </div>
        </div>
      </article>

      <MoreToRead posts={more} />

      {onPhones.length > 0 && (
        <aside aria-label="Columna lateral" className="px-4 pb-16 sm:px-6 lg:hidden">
          <ul className="mx-auto grid w-(--side-column) max-w-full gap-8 md:w-[632px] md:grid-cols-2 md:items-start">
            {onPhones}
          </ul>
        </aside>
      )}
    </>
  )
}
