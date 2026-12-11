'use client'

import type { ReactNode } from 'react'

import { deletePostsFromTrash, restorePostsFromTrash } from '@/actions/postTrash'
import { TrashTable } from '@/components/admin/TrashTable'

import { CoverThumb } from '../CoverThumb'
import type { Row } from '../PostTable'
import { StatePill } from '../StatePill'

/**
 * The posts' Papelera (#170): Restaurar brings posts back as Borradores; Eliminar para siempre only for those who
 * may (guests can't, #167).
 */
export function PostTrash({
  rows,
  canDelete,
  empty,
}: {
  rows: Row[]
  canDelete: boolean
  empty: ReactNode
}) {
  return (
    <TrashTable
      rows={rows.map((row) => ({ ...row, name: row.title || 'Sin título' }))}
      noun={{ one: 'nota', many: 'notas', feminine: true }}
      empty={empty}
      minWidth={760}
      onRestore={(ids) => restorePostsFromTrash({ ids })}
      onDelete={canDelete ? (ids) => deletePostsFromTrash({ ids }) : undefined}
      columns={[
        { label: 'Imagen', className: 'w-[88px]', cell: (row) => <CoverThumb src={row.cover} /> },
        {
          label: 'Título',
          cell: (row) => (
            <span className={row.title ? 'font-medium' : 'text-muted italic'}>{row.name}</span>
          ),
        },
        { label: 'Estado', className: 'w-[150px]', cell: (row) => <StatePill state={row.state} /> },
        {
          label: 'Eliminada',
          className: 'w-[150px]',
          cellClassName: 'whitespace-nowrap tabular-nums',
          cell: (row) => row.deleted,
        },
      ]}
    />
  )
}
