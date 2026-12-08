'use client'

import { useState } from 'react'

import { type AdBlock, dayNumbers, placeNames, typeNames } from '../../adBlock'
import { BlockPanel } from '../../BlockPanel'

const th = 'border-b border-line bg-nav px-2.5 py-2 text-left text-[13px] font-medium text-muted'
const td = 'border-b border-line px-2.5 py-2.5'

/** The Terminadas table (#111 board): Nombre, Tipo, Lugar, Desde, Hasta and Editar, which opens the ad panel. */
export function EndedTable({ rows }: { rows: AdBlock[] }) {
  const [editing, setEditing] = useState<number>()
  // Renewed or switched off in the panel, it leaves this list: the panel closes.
  const block = rows.find((b) => b.id === editing)

  if (rows.length === 0)
    return (
      <p className="px-3 py-10 text-center text-muted">Todavía no hay publicidades terminadas.</p>
    )

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr>
              <th className={th}>Nombre</th>
              <th className={th}>Tipo</th>
              <th className={th}>Lugar</th>
              <th className={th}>Desde</th>
              <th className={th}>Hasta</th>
              <th className={th}>
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={`${td} font-semibold`}>{row.name}</td>
                <td className={td}>{typeNames[row.type]}</td>
                <td className={td}>{placeNames[row.location]}</td>
                <td className={`${td} tabular-nums`}>
                  {row.startDate ? dayNumbers(row.startDate) : '—'}
                </td>
                <td className={`${td} tabular-nums`}>{dayNumbers(row.endDate)}</td>
                <td className={`${td} text-right`}>
                  <button
                    type="button"
                    className="btn-ghost px-2.5 py-1 text-[13px]"
                    aria-label={`Editar «${row.name}»`}
                    onClick={() => setEditing(row.id)}
                  >
                    Editar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <BlockPanel
        editing={block && { block, location: block.location }}
        onClose={() => setEditing(undefined)}
      />
    </>
  )
}
