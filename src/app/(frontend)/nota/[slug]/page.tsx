import config from '@payload-config'
import { RichText } from '@payloadcms/richtext-lexical/react'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

// No posts at build time: each renders on its first visit, then stays cached until a save refreshes it (ADR 0003).
export async function generateStaticParams() {
  return []
}

const formatDate = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'long',
  timeZone: 'America/Argentina/Buenos_Aires',
}).format

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config })
  const {
    docs: [post],
  } = await payload.find({
    collection: 'posts',
    where: { slug: { equals: slug }, _status: { equals: 'published' } },
    limit: 1,
    depth: 1,
    populate: { staff: { name: true } },
  })
  if (!post) notFound()

  const author = typeof post.author === 'object' ? post.author?.name : undefined

  return (
    <article className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-3xl font-bold">{post.title}</h1>
      <p className="mt-3 text-lg text-neutral-700">{post.summary}</p>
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
          className="mt-6 space-y-4 [&_a]:underline [&_h2]:text-2xl [&_h2]:font-bold [&_h3]:text-xl [&_h3]:font-bold [&_h4]:font-bold"
        />
      )}
    </article>
  )
}
