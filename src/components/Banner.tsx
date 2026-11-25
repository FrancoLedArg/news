import config from '@payload-config'
import { getPayload } from 'payload'

import { BlockCard } from '@/components/BlockCard'
import { asImage, madeFile, UploadedImage } from '@/components/UploadedImage'
import { blocksOnSite } from '@/lib/blockStatus'

/** The banner: under the menu on every page but posts, which place it in the text. Not drawn when no block is showing; two stack in staff's order. */
export async function Banner() {
  const blocks = await blocksOnSite(await getPayload({ config }), 'banner', new Date())
  if (blocks.length === 0) return null
  return (
    <ul className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pt-4">
      {blocks.map((block) => {
        const image = asImage(block.image)
        if (!image) return null
        const phone = asImage(block.phoneImage)
        const phoneFile = phone && madeFile(phone, 'large')
        return (
          <BlockCard key={block.id} block={block}>
            <picture>
              {phoneFile?.url && (
                <source
                  media="(max-width: 639px)"
                  srcSet={phoneFile.url}
                  width={phoneFile.width ?? undefined}
                  height={phoneFile.height ?? undefined}
                />
              )}
              <UploadedImage image={image} size="large" className="h-auto w-full object-contain" />
            </picture>
          </BlockCard>
        )
      })}
    </ul>
  )
}
