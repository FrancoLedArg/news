import type { ComponentProps } from 'react'

import { type Image, imageUrl } from '@/utils/db/images'

type Props = Omit<ComponentProps<'img'>, 'src' | 'alt' | 'width' | 'height'> & {
  image: Pick<Image, 'filename' | 'alt' | 'width' | 'height'>
}

/** An uploaded image: its one WebP file, at most 1200 px wide (#168). */
export function UploadedImage({ image, ...props }: Props) {
  return (
    <img
      src={imageUrl(image)}
      width={image.width}
      height={image.height}
      alt={image.alt}
      {...props}
    />
  )
}
