import { Button, ExternalLinkIcon } from '@payloadcms/ui'
import type { DefaultServerCellComponentProps } from 'payload'

import { isLive } from '@/lib/postStatus'
import type { Post } from '@/payload-types'

/** "Ver en el sitio" on a post that is on the site now, opening its page in a new tab. Not in the Papelera. */
export async function ViewOnSiteCell({
  rowData,
  viewType,
  payload,
}: DefaultServerCellComponentProps) {
  // Payload 3.94 also renders a ui field's Cell in the edit form, with no row.
  if (!rowData || viewType === 'trash' || !(await isLive(payload, rowData as Post))) return null
  return (
    <Button
      el="anchor"
      url={`/nota/${(rowData as Post).slug}`}
      newTab
      buttonStyle="icon-label"
      icon={<ExternalLinkIcon />}
      aria-label="Ver en el sitio"
      tooltip="Ver en el sitio"
      margin={false}
    />
  )
}
