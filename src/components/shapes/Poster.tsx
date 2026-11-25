import { CardTitle, categoryName, cell, h, Label, Meta, summary, type ShapePost } from './parts'

/** No photo: a solid poster in red (`hot`) or black (`ink`), headline and summary. */
export function Poster({
  post,
  tone,
  className = '',
}: {
  post: ShapePost
  tone: 'ink' | 'hot'
  className?: string
}) {
  const ink = tone === 'ink'
  return (
    <article className={`${cell} ${ink ? 'bg-ink! text-paper' : 'bg-hot! text-ink'} ${className}`}>
      <Label on={tone}>{categoryName(post)}</Label>
      <CardTitle
        post={post}
        className={`mt-4 text-balance ${h.second}`}
        ring={ink ? 'after:outline-marker' : 'after:outline-ink'}
      >
        {/* A solid block sweeps in behind the headline: highlighter on black, black on red. */}
        <span
          className={`sweep ${ink ? 'group-hover:text-ink group-has-[:focus-visible]:text-ink' : '[--sweep-color:var(--ink)] group-hover:text-paper group-has-[:focus-visible]:text-paper'}`}
        >
          {post.title}
        </span>
      </CardTitle>
      <p className={`mt-4 ${summary} ${ink ? 'text-paper/85' : 'text-ink'}`}>{post.summary}</p>
      <Meta post={post} className={`text-[13px] ${ink ? 'text-paper/75' : 'text-ink'}`} />
    </article>
  )
}
