'use client'
import { Button, ExternalLinkIcon } from '@payloadcms/ui'
import type { DefaultCellComponentProps } from 'payload'

import { postStatus } from '@/lib/postStatus'
import type { Post } from '@/payload-types'

/** "Ver en el sitio" on a post that has been published, opening its page in a new tab. Not in the Papelera. */
export function ViewOnSiteCell({ rowData, viewType }: DefaultCellComponentProps) {
  // Payload 3.94 also renders a ui field's Cell in the edit form, with no row.
  if (!rowData || viewType === 'trash' || postStatus(rowData as Post) === 'draft') return null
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
