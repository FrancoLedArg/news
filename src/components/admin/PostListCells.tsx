import type { DefaultServerCellComponentProps } from 'payload'

import { timeZone } from '@/lib/blockStatus'
import { postStatus, postStatusLabels } from '@/lib/postStatus'
import type { Post } from '@/payload-types'

// "2/12/26, 17:13"
const dateTime = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'short',
  timeStyle: 'short',
  hourCycle: 'h23',
  timeZone,
}).format

/** The post list's "Estado" column: Borrador, Pendiente or Publicada as a tinted pill (#105). */
export function PostStatusCell({ rowData }: DefaultServerCellComponentProps) {
  // Payload 3.94 also renders a ui field's Cell in the edit form, with no row.
  if (!rowData) return null
  const status = postStatus(rowData as Post)
  return <span className={`post-status post-status--${status}`}>{postStatusLabels[status]}</span>
}

/** The post list's "Publicada" column: date and time in Argentina, "—" for a post never published. */
export function PublishedCell({ cellData }: DefaultServerCellComponentProps) {
  return <span>{cellData ? dateTime(new Date(cellData as string)) : '—'}</span>
}
