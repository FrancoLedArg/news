'use client'

import { HugeiconsIcon } from '@hugeicons/react'
import { Search01Icon } from '@hugeicons/core-free-icons'
import { useState } from 'react'

import { AdminLink } from '@/components/admin/AdminLink'
import { roleNames, type Role } from '@/lib/auth/permissions'

// "Martin" finds "Martín".
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** The search and the table (#152 board 1A, #181: a Rol column). Staff are a handful, so the search runs here. */
export function StaffTable({
  staff,
}: {
  staff: { id: number; name: string; email: string; role: string | null; banned: boolean }[]
}) {
  const [search, setSearch] = useState('')
  const shown = staff.filter((s) => plain(s.name).includes(plain(search.trim())))

  return (
    <>
      <label className="flex min-h-10 items-center gap-2 rounded-ui border border-field-line bg-canvas px-3 text-muted focus-within:border-fg focus-within:ring-3 focus-within:ring-chip">
        <HugeiconsIcon icon={Search01Icon} size={16} strokeWidth={2} aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por Nombre"
          aria-label="Buscar por Nombre"
          className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-muted"
        />
      </label>
      <div className="overflow-x-auto rounded-ui border border-line">
        <table className="w-full min-w-[560px] border-collapse">
          <thead>
            <tr className="bg-nav text-left text-[12.5px] text-muted">
              {['Nombre', 'Correo', 'Rol', 'Acceso'].map((column) => (
                <th
                  key={column}
                  scope="col"
                  className="border-b border-line px-4 py-2.5 font-semibold"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.id} className="border-b border-line last:border-b-0">
                <td className="px-4 py-[13px]">
                  <AdminLink href={`/staff/${s.id}`} className="font-semibold hover:underline">
                    {s.name}
                  </AdminLink>
                </td>
                <td className="px-4 py-[13px]">{s.email}</td>
                <td className="px-4 py-[13px]">{roleNames[(s.role ?? 'guest') as Role]}</td>
                <td className="px-4 py-[13px]">
                  <span
                    className={`rounded-full px-[9px] py-0.5 text-[12px] font-semibold ${s.banned ? 'bg-chip text-fg' : 'bg-ok text-ok-fg'}`}
                  >
                    {s.banned ? 'No' : 'Sí'}
                  </span>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-[13px] text-muted">
                  Nadie se llama así.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {shown.length > 0 && (
        <p className="text-[13px] text-muted">
          1–{shown.length} de {shown.length}
        </p>
      )}
    </>
  )
}
