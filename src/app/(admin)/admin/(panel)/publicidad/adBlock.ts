import type { AdState } from '@/utils/blockStatus'
import type { MapRow } from '@/utils/db/blocks'

export type Place = MapRow['location']
export type PanelImage = { id: number; url: string; width: number; height: number }

/** What the map, Terminadas and the panel show of a block, built on the server with its state for today. */
export type AdBlock = {
  id: number
  type: MapRow['type']
  location: Place
  /** The advertiser, the promo's name or the widget's name. */
  name: string
  widget: MapRow['widget']
  link: string
  startDate: string
  endDate: string
  slots: number
  active: boolean
  image: PanelImage | null
  phoneImage: PanelImage | null
  state: AdState
}

export const placeNames: Record<Place, string> = { banner: 'Banner', side: 'Columna lateral' }
export const typeNames: Record<AdBlock['type'], string> = {
  ad: 'Publicidad',
  promo: 'Promoción propia',
  widget: 'Widget',
}

/** The state strip and pill colours (#111 board): green, amber, red, blue, grey. */
export const toneClasses: Record<AdState['tone'], string> = {
  ok: 'bg-ok text-ok-fg',
  warn: 'bg-warn-soft text-warn-text',
  bad: 'bg-hot text-hot-fg',
  info: 'bg-info text-info-fg',
  off: 'bg-chip text-muted',
}

/** "2 espacios". */
export const spaces = (n: number) => `${n} espacio${n === 1 ? '' : 's'}`

/** "30/11/2026" from a `YYYY-MM-DD` day. */
export const dayNumbers = (day: string) => day.split('-').reverse().join('/')
