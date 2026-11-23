import type { ComponentProps } from 'react'

import type { Image } from '@/payload-types'

type Props = Omit<ComponentProps<'img'>, 'src' | 'alt' | 'width' | 'height'> & {
  image: Image
  size: 'card' | 'large'
}

/**
 * Shows one of the sizes made at upload (ADR 0005), never the original photo. An upload smaller than the size
 * has none, and is shown as uploaded.
 */
export function UploadedImage({ image, size, ...props }: Props) {
  const made = image.sizes?.[size]
  const file = made?.url ? made : image
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Next.js's image optimizer is off (ADR 0005)
    <img
      src={file.url ?? undefined}
      width={file.width ?? undefined}
      height={file.height ?? undefined}
      alt={image.alt}
      {...props}
    />
  )
}

/** A deleted image leaves an id or null behind. */
export const asImage = (value: number | Image | null | undefined) =>
  typeof value === 'object' && value ? value : undefined
