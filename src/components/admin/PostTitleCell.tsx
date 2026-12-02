'use client'
import { DefaultCell } from '@payloadcms/ui'
import type { DefaultCellComponentProps } from 'payload'

/** The title opens the post too: Payload links only the first column, here the image. */
export function PostTitleCell(props: DefaultCellComponentProps) {
  return <DefaultCell {...props} link />
}
