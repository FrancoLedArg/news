'use client'

import { useEffect, useRef } from 'react'

type Network = 'Instagram' | 'X' | 'Facebook'

declare global {
  interface Window {
    instgrm?: { Embeds: { process: () => void } }
    twttr?: { widgets: { load: (el?: HTMLElement) => void } }
    FB?: { XFBML: { parse: (el?: HTMLElement) => void } }
  }
}

// Each network's official embed script, and how to draw the posts it finds once it has loaded.
const scripts: Record<Network, { src: string; draw: (el: HTMLElement) => void }> = {
  Instagram: {
    src: 'https://www.instagram.com/embed.js',
    draw: () => window.instgrm?.Embeds.process(),
  },
  X: {
    src: 'https://platform.twitter.com/widgets.js',
    draw: (el) => window.twttr?.widgets.load(el),
  },
  Facebook: {
    src: 'https://connect.facebook.net/es_LA/sdk.js#version=v24.0',
    draw: (el) => window.FB?.XFBML.parse(el),
  },
}

// Each script once per page load. Not next/script: a second <Script> mounted while the first is still loading never
// gets its onReady, and two posts of one network, or Facebook waiting for Instagram, need exactly that.
const loading = new Map<string, Promise<void>>()
function load(src: string) {
  if (!loading.has(src)) {
    loading.set(
      src,
      new Promise((resolve, reject) => {
        const script = Object.assign(document.createElement('script'), { src, async: true })
        script.onload = () => resolve()
        script.onerror = reject
        document.body.append(script)
      }),
    )
  }
  return loading.get(src)!
}

/**
 * An Instagram, X or Facebook post in the network's own embed code (#92). The network's script loads only when the
 * reader scrolls near the post; until then, or if the script fails, the reader sees a link to the post.
 */
export function SocialEmbed({ network, url }: { network: Network; url: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current!
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        // Instagram's script stops working when Facebook's loaded first (both are Meta's): on a page with both,
        // Instagram's goes first.
        const first =
          network === 'Facebook' && document.querySelector('.instagram-media')
            ? load(scripts.Instagram.src).catch(() => {})
            : Promise.resolve()
        first
          .then(() => load(scripts[network].src))
          .then(() => scripts[network].draw(el))
          // The link stays.
          .catch(() => {})
      },
      { rootMargin: '800px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [network])

  const link = (
    <a
      href={url}
      rel="noopener noreferrer"
      target="_blank"
      className="border-b-2 border-ink hover:bg-marker"
    >
      Ver la publicación en {network}
    </a>
  )
  return (
    <div ref={box} className="w-full max-w-[500px]">
      {network === 'Instagram' && (
        <blockquote
          className="instagram-media"
          data-instgrm-permalink={url}
          data-instgrm-version="14"
        >
          {link}
        </blockquote>
      )}
      {network === 'X' && (
        <blockquote className="twitter-tweet" data-dnt="true" data-lang="es">
          {link}
        </blockquote>
      )}
      {network === 'Facebook' && (
        <div className="fb-post" data-href={url} data-width="500">
          <blockquote cite={url} className="fb-xfbml-parse-ignore">
            {link}
          </blockquote>
        </div>
      )}
    </div>
  )
}
