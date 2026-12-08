import { widgetNames } from '@/utils/blockInput'
import { adState } from '@/utils/blockStatus'
import type { MapRow } from '@/utils/db/blocks'
import { imageUrl } from '@/utils/db/images'

import type { AdBlock } from './adBlock'

const panelImage = (image: MapRow['image']) =>
  image && { id: image.id, url: imageUrl(image), width: image.width, height: image.height }

/** What staff call a block: the advertiser, the promo's name or the widget's name. */
export const blockName = (row: Pick<MapRow, 'type' | 'widget' | 'advertiser' | 'name'>) =>
  (row.widget ? widgetNames[row.widget] : row.type === 'ad' ? row.advertiser : row.name) ||
  'Sin nombre'

/** A block as the map, Terminadas and the panel get it (server only: it reads the image addresses). */
export function toAdBlock(row: MapRow, now: Date): AdBlock {
  return {
    id: row.id,
    type: row.type,
    location: row.location,
    name: blockName(row),
    widget: row.widget,
    link: row.link ?? '',
    startDate: row.startDate ?? '',
    endDate: row.endDate ?? '',
    slots: row.slots,
    active: row.active,
    image: panelImage(row.image),
    phoneImage: panelImage(row.phoneImage),
    state: adState(row, now),
  }
}
