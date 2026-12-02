import { Pill } from '@payloadcms/ui'
import type { DefaultServerCellComponentProps } from 'payload'

/** The staff list's "Acceso" column. */
export function AccessCell({ cellData }: DefaultServerCellComponentProps) {
  return cellData === false ? (
    <Pill pillStyle="light-gray">No</Pill>
  ) : (
    <Pill pillStyle="success">Sí</Pill>
  )
}
