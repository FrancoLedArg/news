import { BlockCard } from '@/components/BlockCard'
import { UploadedImage } from '@/components/UploadedImage'
import { blocksOnSite } from '@/utils/db/blocks'
import { imageUrl } from '@/utils/db/images'

/** The banner under the menu, on every page. Not drawn when no block is showing; two stack in staff's order. */
export async function Banner() {
  const blocks = await blocksOnSite('banner', new Date())
  if (blocks.length === 0) return null
  return (
    <ul className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pt-4">
      {blocks.map((block) => {
        const { image, phoneImage: phone } = block
        if (!image) return null
        return (
          <BlockCard key={block.id} block={block}>
            <picture>
              {phone && (
                <source
                  media="(max-width: 639px)"
                  srcSet={imageUrl(phone)}
                  width={phone.width}
                  height={phone.height}
                />
              )}
              <UploadedImage image={image} className="h-auto w-full object-contain" />
            </picture>
          </BlockCard>
        )
      })}
    </ul>
  )
}
