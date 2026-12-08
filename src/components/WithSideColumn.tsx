import type { ReactNode } from 'react'

import { BlockCard } from '@/components/BlockCard'
import DollarWidget from '@/components/blocks/card-10'
import WeatherWidget from '@/components/blocks/card-9'
import { UploadedImage } from '@/components/UploadedImage'
import { blocksOnSite } from '@/utils/db/blocks'
import { lastGoodReadings } from '@/utils/db/widgetChecks'
import { dollarToShow, weatherToShow } from '@/utils/readings'

/**
 * A page's news with the side column beside it, or below it on phones. The column is one slot wide
 * (--side-column in sideColumn.css); a block of height 2 is two slots tall. With no block showing, the news takes
 * the full width.
 */
export async function WithSideColumn({ children }: { children: ReactNode }) {
  const now = new Date()
  const blocks = await blocksOnSite('side', now)
  const readings = blocks.some((b) => b.type === 'widget') ? await lastGoodReadings() : undefined
  return (
    <div className="page page-columns">
      <div>{children}</div>
      {blocks.length > 0 && (
        <aside
          aria-label="Columna lateral"
          className="mx-auto w-(--side-column) max-w-full shrink-0"
        >
          <ul className="flex flex-col gap-4">
            {blocks.map((block) => {
              const id = `bloque-${block.id}`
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
              if (!block.image) return null
              return (
                <BlockCard
                  key={block.id}
                  block={block}
                  style={{ aspectRatio: `1 / ${block.slots}` }}
                >
                  <UploadedImage
                    image={block.image}
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                </BlockCard>
              )
            })}
          </ul>
        </aside>
      )}
    </div>
  )
}
