'use client'

import { useState, type ComponentProps } from 'react'

import { Logo } from '@/components/Logo'

type Props = Omit<ComponentProps<'img'>, 'src' | 'alt' | 'className'> & {
  /** Missing when the image was deleted: the photo shows as failed. */
  src?: string | null
  alt: string
  /** For the 16:9 frame, e.g. its width. */
  className?: string
}

/**
 * A post photo (#89): always 16:9, photo grey while it loads, a grey box with the logo faded if it fails. Inside a
 * `group` (a card), it zooms 2.5% on hover.
 */
export function Photo({ src, alt, className = '', ...img }: Props) {
  const [failed, setFailed] = useState(!src)
  return (
    <div className={`relative aspect-video overflow-hidden bg-photo ${className}`}>
      {failed ? (
        <div role="img" aria-label={alt} className="grid size-full place-items-center">
          <Logo className="px-1.5 pt-[5px] pb-1 text-[13px] opacity-35" />
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- Next.js's image optimizer is off (ADR 0005)
        <img
          {...img}
          src={src ?? undefined}
          alt={alt}
          onError={() => setFailed(true)}
          // An image that failed before React loaded fires no onError: it is complete with no width.
          ref={(el) => {
            if (el?.complete && el.naturalWidth === 0) setFailed(true)
          }}
          className="photo-zoom block size-full object-cover"
        />
      )}
    </div>
  )
}
