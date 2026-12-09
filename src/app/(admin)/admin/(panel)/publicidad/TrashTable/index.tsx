'use client'

import { deleteBlocksAction, restoreBlocksAction } from '@/actions/blocks'
import { TrashTable as Trash } from '@/components/admin/TrashTable'

import { type Place, placeNames, typeNames } from '../adBlock'

type Row = {
  id: number
  name: string
  type: keyof typeof typeNames
  location: Place
  deleted: string
}

/**
 * The blocks' Papelera (#170), the same table as the posts' one. Restaurar brings a block back as Inactiva, last in
 * its place.
 */
export function TrashTable({ rows }: { rows: Row[] }) {
  return (
    <Trash
      rows={rows}
      noun={{ one: 'bloque', many: 'bloques', feminine: false }}
      empty="La Papelera está vacía."
      minWidth={560}
      onRestore={(ids) => restoreBlocksAction({ ids })}
      onDelete={(ids) => deleteBlocksAction({ ids })}
      columns={[
        { label: 'Nombre', cellClassName: 'font-medium', cell: (row) => row.name },
        { label: 'Tipo', className: 'w-[170px]', cell: (row) => typeNames[row.type] },
        { label: 'Lugar', className: 'w-[160px]', cell: (row) => placeNames[row.location] },
        {
          label: 'Eliminado',
          className: 'w-[150px]',
          cellClassName: 'whitespace-nowrap tabular-nums',
          cell: (row) => row.deleted,
        },
      ]}
    />
  )
}
