import type { DefaultServerCellComponentProps, UIFieldServerProps } from 'payload'

import { categoryUsage } from '@/lib/categoryUsage'

const count = (n: number) => n.toLocaleString('es-AR')

/** The categories list's "Notas" column: posts that use it, drafts included. */
export async function CategoryPostsCell({ rowData, payload }: DefaultServerCellComponentProps) {
  // Payload 3.94 also renders a ui field's Cell in the edit form, with no row.
  if (!rowData?.id) return null
  return <span>{count((await categoryUsage(payload, rowData.id)).total)}</span>
}

/** The category form's read-only "Notas" in the side column. */
export async function CategoryPostsField({ id, payload }: UIFieldServerProps) {
  if (id === undefined) return null
  const { total } = await categoryUsage(payload, Number(id))
  return (
    <div className="field-type">
      <span className="field-label">Notas</span>
      <p>{count(total)}</p>
    </div>
  )
}
