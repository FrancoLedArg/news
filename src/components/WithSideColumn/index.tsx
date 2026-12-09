import type { ReactNode } from 'react'

import { BlockCard } from '@/components/BlockCard'
import { DollarWidget } from '@/components/DollarWidget'
import { MostReadWidget } from '@/components/MostReadWidget'
import { UploadedImage } from '@/components/UploadedImage'
import { WeatherWidget } from '@/components/WeatherWidget'
import { blocksOnSite, type SiteBlock } from '@/utils/db/blocks'

const widgets = { weather: WeatherWidget, dollar: DollarWidget, mostRead: MostReadWidget }

/** One block, as tall as its slots: each slot is a square as wide as the column (--side-column, 300px). */
function SideBlock({ block }: { block: SiteBlock }) {
  const Widget = block.widget && widgets[block.widget]
  return (
    <div data-block className="min-h-0 w-full" style={{ aspectRatio: `1 / ${block.slots}` }}>
      {Widget ? (
        <Widget />
      ) : (
        <BlockCard block={block}>
          <UploadedImage
            image={block.image!}
            loading="lazy"
            className="h-full w-full object-contain"
          />
        </BlockCard>
      )}
    </div>
  )
}

const stack = 'flex flex-col gap-4'

/**
 * A page's news with the side column beside it, or after it on phones (#93): the side blocks in staff's order from
 * the ads map. With `sticky` (the post page), the first block stays beside the top of the page and the rest stick
 * while reading, on desktop. With no block showing, the news takes the full width.
 */
export async function WithSideColumn({
  children,
  sticky = false,
}: {
  children: ReactNode
  sticky?: boolean
}) {
  const blocks = (await blocksOnSite('side', new Date())).filter(
    (block) => (block.type === 'widget' ? block.widget : block.image) !== null,
  )
  const [first, ...rest] = blocks.map((block) => <SideBlock key={block.id} block={block} />)
  return (
    <div className="page page-columns">
      <div>{children}</div>
      {first && (
        <aside
          aria-label="Columna lateral"
          className={`mx-auto w-(--side-column) max-w-full lg:self-stretch ${stack}`}
        >
          {first}
          {sticky ? (
            // 82px: under the sticky header (66px) with a 16px gap.
            <div className={`${stack} lg:sticky lg:top-[82px]`}>{rest}</div>
          ) : (
            rest
          )}
        </aside>
      )}
    </div>
  )
}
