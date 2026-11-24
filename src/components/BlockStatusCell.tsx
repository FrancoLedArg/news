import type { DefaultServerCellComponentProps } from 'payload'

import { blockStatus } from '@/lib/blockStatus'

/** The admin list's "Estado" column: on the site today, or why not. */
export function BlockStatusCell({ rowData }: DefaultServerCellComponentProps) {
  // Payload 3.94 also renders a ui field's Cell in the edit form, with no row.
  if (!rowData) return null
  return <span>{blockStatus(rowData, new Date())}</span>
}
