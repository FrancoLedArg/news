import Link from 'next/link'

/**
 * A card's headline, linking to the post. The link covers the whole card (put `group relative` on the card), so
 * the card is one link and the highlighter sweeps on hover anywhere on it.
 */
export function CardHeadline({
  post,
  as: Tag = 'h2',
  className,
}: {
  post: { slug: string | null; title: string | null }
  as?: 'h2' | 'h3'
  /** The headline size, e.g. text-card. */
  className: string
}) {
  return (
    <Tag className={`headline ${className}`}>
      <Link href={`/post/${post.slug}`} className="after:absolute after:inset-0">
        <span className="sweep">{post.title}</span>
      </Link>
    </Tag>
  )
}
