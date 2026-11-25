import type { ComponentProps } from 'react'

import type { Image } from '@/payload-types'

type Props = Omit<ComponentProps<'img'>, 'src' | 'alt' | 'width' | 'height'> & {
  image: Image
  size: Size
}

type Size = 'card' | 'large' | 'side' | 'landscape' | 'full'

/** The file of one size made at upload, or the original when the upload was smaller than that size. */
export function madeFile(image: Image, size: Size) {
  const made = image.sizes?.[size]
  return made?.url ? made : image
}

/**
 * Shows one of the sizes made at upload (ADR 0005), never the original photo. An upload smaller than the size
 * has none, and is shown as uploaded.
 */
export function UploadedImage({ image, size, ...props }: Props) {
  const file = madeFile(image, size)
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

/** Keeps the photo's focal point (set by staff in "Editar imagen") in view when CSS crops it with object-fit. */
export const focalPoint = (image: Image) => ({
  objectPosition: `${image.focalX ?? 50}% ${image.focalY ?? 50}%`,
})
