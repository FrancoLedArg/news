'use client'
import { useEffect, useState, type ReactNode } from 'react'

import { PostTop } from '@/components/post/PostTop'
import { ArchiveItem } from '@/components/shapes/ArchiveItem'
import { Cover } from '@/components/shapes/Cover'
import { Lead } from '@/components/shapes/Lead'
import { Pasted } from '@/components/shapes/Pasted'
import type { ShapePost } from '@/components/shapes/parts'
import { Portrait } from '@/components/shapes/Portrait'
import { Poster } from '@/components/shapes/Poster'
import { ShortLine } from '@/components/shapes/ShortLine'
import { SmallCard } from '@/components/shapes/SmallCard'
import { asImage, UploadedImage } from '@/components/UploadedImage'
import type { Missing, PostField } from '@/lib/postComplete'

export type PreviewPost = ShapePost & { coverCaption?: string | null }

/** What the post form sends the preview page, as JSON: the post as typed, what it lacks, and which places to draw. */
export type PreviewMessage = { post: PreviewPost; missing: Missing[]; places?: PlaceName[] }

type TopPost = Parameters<typeof PostTop>[0]['post']

// A place is marked when a field it needs is missing (missingForPublish, src/lib/postComplete.ts).
const [T, H, B, I, C] = ['title', 'highlight', 'summary', 'coverImage', 'categories'] as PostField[]

// A card on Home's wall sits in a black frame.
const wall = 'border-2 border-ink'

// Every place a post goes through (#68), in the order it meets them. `width` is about the place's box on Home.
const places = {
  cover: { label: 'Tapa', needs: [T, H, B, I, C], draw: (p) => <Cover post={p} level={2} /> },
  lead: {
    label: 'Lo último: tarjeta grande',
    needs: [T, B, I, C],
    width: `${wall} max-w-[860px]`,
    draw: (p) => <Lead post={p} />,
  },
  portrait: {
    label: 'Lo último: tarjeta vertical',
    needs: [T, B, I, C],
    width: `${wall} max-w-[440px]`,
    draw: (p) => <Portrait post={p} />,
  },
  pasted: {
    label: 'Lo último: foto pegada',
    needs: [T, I, C],
    width: `${wall} max-w-[440px]`,
    draw: (p) => <Pasted post={p} />,
  },
  hotPoster: {
    label: 'Lo último: afiche rojo',
    needs: [T, B, C],
    width: `${wall} max-w-[440px]`,
    draw: (p) => <Poster post={p} tone="hot" />,
  },
  smallCard: {
    label: 'Lo último: tarjeta chica',
    needs: [T, I, C],
    width: `${wall} max-w-[340px]`,
    draw: (p) => <SmallCard post={p} />,
  },
  inkPoster: {
    label: 'Lo último: afiche negro',
    needs: [T, B, C],
    width: `${wall} max-w-[440px]`,
    draw: (p) => <Poster post={p} tone="ink" />,
  },
  shortLine: {
    label: 'Lo último: línea corta',
    needs: [T, C],
    width: `${wall} flex max-w-[340px]`,
    draw: (p) => <ShortLine post={p} />,
  },
  archive: {
    label: 'Del archivo',
    needs: [T, I, C],
    width: 'max-w-[640px]',
    draw: (p) => <ArchiveItem post={p} />,
  },
  more: {
    label: 'Más para leer',
    needs: [T, I, C],
    width: `${wall} max-w-[440px]`,
    draw: (p) => <SmallCard post={p} />,
  },
  top: {
    label: 'Arriba de la nota',
    needs: [T, H, B, I, C],
    draw: (p) => <PostTop post={{ ...p, title: p.title ?? '' } as TopPost} />,
  },
  whatsapp: {
    label: 'Link en WhatsApp',
    needs: [T, B, I],
    width: 'max-w-[380px]',
    draw: (p) => <LinkPreview post={p} />,
  },
} satisfies Record<
  string,
  { label: string; needs: PostField[]; width?: string; draw: (post: PreviewPost) => ReactNode }
>

export type PlaceName = keyof typeof places

/** What WhatsApp shows for a shared link: the 1200×630 photo in colour, the title, the Bajada and the site. */
function LinkPreview({ post }: { post: PreviewPost }) {
  const image = asImage(post.coverImage)
  return (
    <div className="rounded-lg bg-[#d9fdd3] p-1 text-[14px] text-[#111b21] shadow-sm">
      <div className="overflow-hidden rounded-md bg-black/5">
        {image && (
          <UploadedImage
            image={image}
            size="linkPreview"
            className="aspect-[1200/630] w-full object-cover"
          />
        )}
        <div className="p-2.5">
          <p className="line-clamp-2 leading-snug font-semibold">{post.title}</p>
          <p className="mt-0.5 line-clamp-2 text-[13px] text-black/60">{post.summary}</p>
          <p className="mt-1 text-[12px] text-black/50">{location.host}</p>
        </div>
      </div>
    </div>
  )
}

/**
 * The post in every place it appears, drawn with the site's own components inside the post form's preview frame.
 * The form sends the post by message (SitePreview.tsx); nothing here reads the database.
 */
export function SitePlaces() {
  const [message, setMessage] = useState<PreviewMessage | null>(null)

  useEffect(() => {
    const receive = (e: MessageEvent) => {
      // Only the admin page that holds this frame may send the post.
      if (e.origin === location.origin && e.source === window.parent && typeof e.data === 'string')
        setMessage(JSON.parse(e.data))
    }
    addEventListener('message', receive)
    window.parent.postMessage('ready', location.origin)
    return () => removeEventListener('message', receive)
  }, [])

  if (!message) return null
  const { post, missing } = message
  return (
    <div className="flex flex-col gap-14 py-8">
      {(message.places ?? (Object.keys(places) as PlaceName[])).map((name) => {
        const { label, needs, draw, ...rest } = places[name]
        const width = 'width' in rest ? rest.width : undefined
        const marked = missing.filter((item) => needs.includes(item.field))
        const mark =
          marked.length > 0 ? ' outline-4 -outline-offset-4 outline-hot outline-dashed' : ''
        return (
          <section key={name} aria-label={label}>
            <div className="mx-auto mb-4 flex max-w-page flex-wrap items-center gap-3 px-4 sm:px-6 lg:px-8">
              <p className="rotulo text-[12px]">{label}</p>
              {marked.length > 0 && (
                <p className="bg-hot px-2 py-1 text-[14px] font-semibold text-ink">
                  Falta: {marked.map((item) => item.text).join(' · ')}
                </p>
              )}
            </div>
            {/* A picture of the site: hover, clicks and Tab never reach it. */}
            <div inert className="pointer-events-none">
              {width ? (
                <div className="mx-auto max-w-page px-4 sm:px-6 lg:px-8">
                  <div className={`${width}${mark}`}>{draw(post)}</div>
                </div>
              ) : (
                <div className={`relative${mark}`}>{draw(post)}</div>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
