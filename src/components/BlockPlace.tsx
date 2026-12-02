import type { UIFieldServerProps } from 'payload'

import { BlockSite } from '@/components/admin/BlockForm'
import { readAdsMap } from '@/lib/adsMap'
import type { Block } from '@/payload-types'

const places = { banner: 'Banner', side: 'Columna lateral' } as const

/**
 * The block form's place on the site, under its title ("Columna lateral · 3º"), as the map shows it; only the map
 * moves a block. Under it, an ad or promo is drawn between the blocks above and below it (#111, layout C).
 */
export async function BlockPlace({ data, id, payload }: UIFieldServerProps) {
  const { location = 'side', type } = (data ?? {}) as Partial<Block>
  const map = await readAdsMap(payload, new Date())
  const list = map[location]
  const at = list.findIndex((b) => b.id === id)
  const ended = at < 0 && map.ended.some((b) => b.id === id)
  const where = ended ? '' : at < 0 ? ' · al final' : ` · ${at + 1}º`
  const [above, below] =
    at < 0 ? [ended ? undefined : list.at(-1), undefined] : [list[at - 1], list[at + 1]]
  return (
    <div className="field-type">
      <p className="block-place">
        {places[location]}
        {where}
      </p>
      {type !== 'widget' && (
        <BlockSite location={location} above={above?.title} below={below?.title} />
      )}
    </div>
  )
}
