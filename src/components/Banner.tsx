import { BlockCard } from '@/components/BlockCard'
import { UploadedImage } from '@/components/UploadedImage'
import { blocksOnSite } from '@/utils/db/blocks'
import { imageUrl } from '@/utils/db/images'

/** The banner under the menu, on every page. Not drawn when no block is showing; two stack in staff's order. */
export async function Banner() {
  const blocks = (await blocksOnSite('banner', new Date())).filter((block) => block.image)
  if (blocks.length === 0) return null
  return (
    <div className="page flex flex-col items-center gap-5 py-5">
      {blocks.map((block) => {
        const { image, phoneImage: phone } = block
        return (
          <div key={block.id} className="w-full max-w-[970px]">
            <BlockCard block={block}>
              <picture>
                {phone && (
                  <source
                    media="(max-width: 639px)"
                    srcSet={imageUrl(phone)}
                    width={phone.width}
                    height={phone.height}
                  />
                )}
                <UploadedImage image={image!} className="block h-auto w-full object-contain" />
              </picture>
            </BlockCard>
          </div>
        )
      })}
    </div>
  )
}
