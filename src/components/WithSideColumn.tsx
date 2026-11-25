import config from '@payload-config'
import { getPayload } from 'payload'
import type { ReactNode } from 'react'

import { BlockCard } from '@/components/BlockCard'
import DollarWidget from '@/components/blocks/card-10'
import WeatherWidget from '@/components/blocks/card-9'
import { asImage, UploadedImage } from '@/components/UploadedImage'
import { blocksOnSite } from '@/lib/blockStatus'
import { dollarToShow, weatherToShow } from '@/lib/readings'
import type { Block } from '@/payload-types'

/**
 * The side column's blocks showing now, and `draw`, which draws one as its list item. A page that draws a block
 * twice (once for desktop, once for phones) passes another `idPrefix` to keep ids unique.
 */
export async function sideColumn() {
  const payload = await getPayload({ config })
  const now = new Date()
  const blocks = await blocksOnSite(payload, 'side', now)
  const readings = blocks.some((b) => b.type === 'widget')
    ? await payload.findGlobal({ slug: 'readings' })
    : undefined
  const draw = (block: Block, idPrefix = 'bloque'): ReactNode => {
    const id = `${idPrefix}-${block.id}`
    if (block.type === 'widget') {
      if (block.widget === 'weather') {
        const weather = weatherToShow(readings?.weather, now)
        return <WeatherWidget key={block.id} id={id} weather={weather} />
      }
      if (block.widget === 'dollar') {
        const dollar = dollarToShow(readings?.dollar, now)
        return <DollarWidget key={block.id} id={id} dollar={dollar} />
      }
      return null
    }
    const image = asImage(block.image)
    if (!image) return null
    return (
      <BlockCard key={block.id} block={block} style={{ aspectRatio: `1 / ${block.slots ?? 1}` }}>
        <UploadedImage
          image={image}
          size="side"
          loading="lazy"
          className="h-full w-full object-contain"
        />
      </BlockCard>
    )
  }
  return { blocks, draw }
}

/**
 * A page's news with the side column beside it, or below it on phones. The column is one slot wide
 * (--side-column in sideColumn.css); a block of height 2 is two slots tall. With no block showing, the news takes
 * the full width.
 */
export async function WithSideColumn({ children }: { children: ReactNode }) {
  const { blocks, draw } = await sideColumn()
  return (
    <div className="mx-auto flex max-w-page flex-col gap-16 px-4 pt-14 pb-20 sm:px-6 lg:flex-row lg:items-start lg:gap-12 lg:px-8 lg:pt-20 lg:pb-28">
      <div className="min-w-0 flex-1">{children}</div>
      {blocks.length > 0 && (
        <aside
          aria-label="Columna lateral"
          className="mx-auto w-(--side-column) max-w-full shrink-0"
        >
          <ul className="flex flex-col gap-4">{blocks.map((block) => draw(block))}</ul>
        </aside>
      )}
    </div>
  )
}
