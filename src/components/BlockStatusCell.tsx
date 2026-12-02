import type { DefaultServerCellComponentProps } from 'payload'

import { adState } from '@/lib/blockStatus'

/** The admin list's "Estado" column: the block's state, as the ads map shows it. */
export function BlockStatusCell({ rowData }: DefaultServerCellComponentProps) {
  // Payload 3.94 also renders a ui field's Cell in the edit form, with no row.
  if (!rowData) return null
  return <span>{adState(rowData, new Date()).label}</span>
}
