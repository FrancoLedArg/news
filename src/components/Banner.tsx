import config from '@payload-config'
import { getPayload } from 'payload'

import { BlockCard } from '@/components/BlockCard'
import { asImage, madeFile, UploadedImage } from '@/components/UploadedImage'
import { blocksOnSite } from '@/lib/blockStatus'

/**
 * The banner, where round 3 puts it: under the cover on Home and category pages, placed in the text on post pages,
 * under the menu on not-found pages. Full width, at most one slot (300px) tall with its frame. An image narrower than
 * the frame sits centered on an ink dot screen, never stretched or cropped. Not drawn when no block is showing; two
 * stack in staff's order.
 */
export async function Banner() {
  const blocks = await blocksOnSite(await getPayload({ config }), 'banner', new Date())
  if (blocks.length === 0) return null
  return (
    <ul className="mx-auto flex max-w-page flex-col gap-6 px-4 pt-6 sm:px-6 lg:px-8">
      {blocks.map((block) => {
        const image = asImage(block.image)
        if (!image) return null
        const phone = asImage(block.phoneImage)
        const phoneFile = phone && madeFile(phone, 'large')
        return (
          <BlockCard key={block.id} block={block}>
            <picture className="flex w-full justify-center bg-ink bg-[radial-gradient(rgb(244_244_240/0.16)_1px,transparent_1.6px)] bg-size-[6px_6px]">
              {phoneFile?.url && (
                <source
                  media="(max-width: 639px)"
                  srcSet={phoneFile.url}
                  width={phoneFile.width ?? undefined}
                  height={phoneFile.height ?? undefined}
                />
              )}
              {/* 300px less the frame, its padding and the "Publicidad" tab. */}
              <UploadedImage
                image={image}
                size="large"
                className="h-auto max-h-[calc(var(--side-column)-3.5rem)] w-auto max-w-full"
              />
            </picture>
          </BlockCard>
        )
      })}
    </ul>
  )
}
