import { embedNetwork } from '@/utils/links'

import { SocialEmbed } from './SocialEmbed'

/** The video ID of a YouTube link (watch, youtu.be, shorts, live, embed), or undefined. */
function youtubeId(url: string) {
  const link = new URL(url)
  const id = link.hostname.endsWith('youtu.be')
    ? link.pathname.split('/')[1]
    : (link.searchParams.get('v') ?? link.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1])
  // A real ID is 11 letters, digits, - or _; anything else never reaches the player's address.
  return id && /^[\w-]{11}$/.test(id) ? id : undefined
}

const fallback = (url: string, network = 'la red') => (
  <p className="my-[1.8em]">
    <a
      href={url}
      rel="noopener noreferrer"
      target="_blank"
      className="border-b-2 border-ink hover:bg-marker"
    >
      Ver en {network}
    </a>
  </p>
)

/**
 * A "Video o red social" card (#92, part A): YouTube's own player as wide as the text, from youtube-nocookie.com and
 * lazy; an Instagram, X or Facebook post alone and centered, through the network's own embed.
 */
export function Embed({ url }: { url: string }) {
  const network = embedNetwork(url)
  if (!network) return url ? fallback(url) : null
  if (network === 'YouTube') {
    const id = youtubeId(url)
    if (!id) return fallback(url, network)
    return (
      <figure className="my-[1.8em] grid gap-2.5">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}`}
          title="Video de YouTube"
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="aspect-video w-full bg-ink"
        />
        <figcaption className="text-source text-muted">Video: YouTube</figcaption>
      </figure>
    )
  }
  return (
    <div className="my-[1.8em] flex justify-center">
      <SocialEmbed network={network} url={url} />
    </div>
  )
}
