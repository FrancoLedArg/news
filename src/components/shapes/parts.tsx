// Small pieces the post shapes share (round 3, #66). Hovers and type roles are utilities in styles.css (rotulo, sweep*).
import Link from 'next/link'
import type { ReactNode } from 'react'

import { asImage, focalPoint, UploadedImage } from '@/components/UploadedImage'
import type { Post } from '@/payload-types'

/**
 * What a shape draws from a post. Fields may be missing, so the post form's preview can draw a draft; the public
 * site only shows complete posts (src/lib/postComplete.ts). Relations are read when populated.
 */
export type ShapePost = Partial<
  Pick<
    Post,
    | 'title'
    | 'highlight'
    | 'summary'
    | 'slug'
    | 'coverImage'
    | 'categories'
    | 'author'
    | 'readingTime'
    | 'publishedAt'
  >
>

export const postHref = (post: ShapePost) => `/nota/${post.slug ?? ''}`

/** The main category is the first one (#68). */
export const categoryName = (post: ShapePost) => {
  const first = post.categories?.[0]
  return typeof first === 'object' ? first.name : undefined
}

export const authorName = (post: ShapePost) =>
  typeof post.author === 'object' ? post.author?.name : undefined

/** A post's date as "25 de noviembre de 2026", in Argentina's time. */
export const formatDate = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'long',
  timeZone: 'America/Argentina/Buenos_Aires',
}).format

/** "Author · 5 min", leaving out what the post doesn't have. */
export const authorAndMinutes = (post: ShapePost) =>
  [authorName(post), post.readingTime && `${post.readingTime} min`].filter(Boolean).join(' · ')

/** Headline sizes on the 5-step scale; the lead card is always the biggest after the cover. */
export const h = {
  lead: 'font-display text-headline-md lg:text-headline-lg',
  second: 'font-display text-headline-sm lg:text-headline-md',
  third: 'font-display text-headline-sm',
  small: 'font-display text-headline-xs',
}
export const summary = 'text-[17px] leading-[1.5] text-pretty'

/** Meta line under a card: author and minutes. Sentence case, readable for readers of 30–60. */
export const authorLine = 'text-[13px] leading-snug text-ink/75'

/**
 * A link that covers its whole card (the card needs `relative` and `group`). Keyboard focus draws a ring around the
 * whole card, in `ring` colour; the headline's own sweep (sweep-band etc.) shows hover and focus.
 */
export const cardLink = (ring = 'after:outline-hot') =>
  `after:absolute after:inset-0 after:z-10 focus-visible:outline-none focus-visible:after:outline-[3px] focus-visible:after:-outline-offset-[3px] ${ring}`

/** A card's headline, linking the whole card to the post. */
export function CardTitle({
  post,
  className,
  ring,
  children,
}: {
  post: ShapePost
  className: string
  ring?: string
  children: ReactNode
}) {
  return (
    <h3 className={className}>
      <Link href={postHref(post)} className={cardLink(ring)}>
        {children}
      </Link>
    </h3>
  )
}

/** A category label: Archivo Expanded caps in ink with a red square, so red never carries small text. */
const tones = {
  paper: ['text-ink', 'bg-hot'],
  ink: ['text-paper', 'bg-marker'],
  hot: ['text-ink', 'bg-ink'],
}
export function Label({
  children,
  className = '',
  on = 'paper',
}: {
  children: ReactNode
  className?: string
  on?: keyof typeof tones
}) {
  const [text, square] = tones[on]
  return (
    <p className={`rotulo flex items-center gap-2 text-[11px] ${text} ${className}`}>
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 ${square}`} />
      {children}
    </p>
  )
}

/** Meta at the foot of a card: author and minutes. */
export const Meta = ({ post, className = authorLine }: { post: ShapePost; className?: string }) => (
  <p className={`mt-auto pt-5 ${className}`}>{authorAndMinutes(post)}</p>
)

/**
 * A post's cover photo as a black and white photocopy. Pass the box's size (aspect or height) in className. A fixed
 * crop (wide, portrait, landscape, square) was cut around the focus point at upload and must match the box's aspect;
 * `full` is the whole photo, placed on its focus point, for boxes that change shape with the screen.
 */
export function Photo({
  post,
  size,
  decorative = false,
  className = '',
}: {
  post: ShapePost
  size: 'wide' | 'portrait' | 'landscape' | 'square' | 'full'
  /** The headline beside it says it all; screen readers skip the photo. */
  decorative?: boolean
  className?: string
}) {
  const image = asImage(post.coverImage)
  return (
    <div className={`photocopy ${className}`}>
      {image && (
        <UploadedImage
          image={image}
          size={size}
          {...(decorative && { alt: '' })}
          loading="lazy"
          style={size === 'full' ? focalPoint(image) : undefined}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  )
}

/** A wall cell: paper, padded, the whole cell a link. */
export const cell = 'group relative flex flex-col bg-paper p-5 lg:p-6'

/** Photo on top, then label, headline and (optionally) summary: the lead, portrait and small cards. */
export function Card({
  post,
  size,
  photo,
  aspect,
  withSummary = true,
  className = '',
}: {
  post: ShapePost
  size: keyof typeof h
  photo: 'wide' | 'portrait' | 'landscape'
  aspect: string
  withSummary?: boolean
  className?: string
}) {
  return (
    <article className={`${cell} ${className}`}>
      <Photo post={post} size={photo} className={aspect} />
      <Label className="mt-5">{categoryName(post)}</Label>
      <CardTitle post={post} className={`mt-3 text-balance ${h[size]}`}>
        <span className="sweep-band">{post.title}</span>
      </CardTitle>
      {withSummary && <p className={`mt-3 max-w-[38rem] text-ink/85 ${summary}`}>{post.summary}</p>}
      <Meta post={post} />
    </article>
  )
}
