import config from '@payload-config'
import { RichText } from '@payloadcms/richtext-lexical/react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import { cache } from 'react'

import { Banner } from '@/components/Banner'
import { asImage, UploadedImage } from '@/components/UploadedImage'
import { WithSideColumn } from '@/components/WithSideColumn'
import { isPreviewing } from '@/lib/preview'
import type { Image } from '@/payload-types'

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
    populate: { staff: { name: true } },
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

const formatDate = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'long',
  timeZone: 'America/Argentina/Buenos_Aires',
}).format

export default async function PostPage({ params }: Props) {
  const post = await findPost((await params).slug)
  if (!post) notFound()

  const author = typeof post.author === 'object' ? post.author?.name : undefined
  const cover = asImage(post.coverImage)

  return (
    <>
      <Banner />
      <WithSideColumn>
        <article className="mx-auto max-w-2xl">
          <h1 className="text-3xl font-bold">{post.title}</h1>
          <p className="mt-3 text-lg text-neutral-700">{post.summary}</p>
          {cover && (
            <figure className="mt-6">
              <UploadedImage image={cover} size="large" className="h-auto w-full" />
              {post.coverCaption && (
                <figcaption className="mt-2 text-sm text-neutral-600">
                  {post.coverCaption}
                </figcaption>
              )}
            </figure>
          )}
          <p className="mt-4 text-sm text-neutral-500">
            {author && <span>Por {author}</span>}
            {author && post.publishedAt && ' · '}
            {post.publishedAt && (
              <time dateTime={post.publishedAt}>{formatDate(new Date(post.publishedAt))}</time>
            )}
          </p>
          {post.body && (
            <RichText
              data={post.body}
              converters={({ defaultConverters }) => ({
                ...defaultConverters,
                upload: ({ node }) => {
                  const image = asImage(node.value as Image)
                  return image ? (
                    <UploadedImage
                      image={image}
                      size="large"
                      loading="lazy"
                      className="h-auto w-full"
                    />
                  ) : null
                },
              })}
              className="mt-6 space-y-4 [&_a]:underline [&_h2]:text-2xl [&_h2]:font-bold [&_h3]:text-xl [&_h3]:font-bold [&_h4]:font-bold"
            />
          )}
        </article>
      </WithSideColumn>
    </>
  )
}
