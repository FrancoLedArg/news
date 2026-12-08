'use client'

import { useState, type ComponentProps } from 'react'

import { Logo } from '@/components/Logo'
import type { Image } from '@/utils/db/images'
import { imageUrl } from '@/utils/imageUrl'

type Props = Omit<ComponentProps<'img'>, 'src' | 'alt' | 'className' | 'width' | 'height'> & {
  /** Missing when the post has none or the image was deleted: the photo shows as failed. */
  image: Pick<Image, 'filename' | 'alt' | 'width' | 'height'> | null | undefined
  /** Next to a headline that says it all (a row card): nothing for screen readers. */
  decorative?: boolean
  /** For the 16:9 frame, e.g. its width. */
  className?: string
}

/**
 * A post photo (#89): a 16:9 frame in the quiet photo grey; the image is shown whole inside it, so one that was not
 * cropped to 16:9 keeps its edges (ADR 0016). If it fails, the grey box shows the logo faded. Inside a `group` (a
 * card), it zooms 2.5% on hover.
 */
export function Photo({ image, decorative, className = '', ...img }: Props) {
  const [failed, setFailed] = useState(!image)
  const alt = decorative ? '' : (image?.alt ?? '')
  return (
    <div className={`relative aspect-video overflow-hidden bg-photo ${className}`}>
      {failed || !image ? (
        <div
          {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}
          className="grid size-full place-items-center"
        >
          <Logo className="px-1.5 pt-[5px] pb-1 text-logo-small opacity-35" />
        </div>
      ) : (
        <img
          {...img}
          src={imageUrl(image)}
          alt={alt}
          width={image.width}
          height={image.height}
          onError={() => setFailed(true)}
          // An image that failed before React loaded fires no onError: it is complete with no width.
          ref={(el) => {
            if (el?.complete && el.naturalWidth === 0) setFailed(true)
          }}
          className="photo-zoom block size-full object-contain"
        />
      )}
    </div>
  )
}
