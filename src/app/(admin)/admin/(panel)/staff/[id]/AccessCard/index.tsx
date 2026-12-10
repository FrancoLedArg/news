'use client'

import { useAction } from 'next-safe-action/hooks'
import { useRouter } from 'next/navigation'
import { useId, useState } from 'react'

import { setStaffAccessAction, setStaffRoleAction } from '@/actions/staff'
import { Dialog } from '@/components/admin/Dialog'
import { useToast } from '@/components/admin/Toasts'
import { roleNames, type Role } from '@/lib/auth/permissions'
import { failedMessage } from '@/utils/refused'

/**
 * Acceso al panel (#152 board 2B, #167): the role, and Quitar acceso (after a confirm) or Devolver acceso (at once).
 * Each saves by itself, and never saves the Nombre and Correo fields.
 */
export function AccessCard({
  person,
}: {
  person: { id: number; name: string; role: string | null; banned: boolean }
}) {
  const router = useRouter()
  const toast = useToast()
  const roleId = useId()
  const [confirming, setConfirming] = useState(false)
  const failed = ({ error }: { error: { serverError?: string } }) =>
    toast({ message: error.serverError ?? failedMessage, tone: 'error' })
  const access = useAction(setStaffAccessAction, {
    onSuccess: () => {
      setConfirming(false)
      router.refresh()
    },
    onError: failed,
  })
  const role = useAction(setStaffRoleAction, {
    onSuccess: () => {
      toast({ message: 'Rol cambiado.' })
      router.refresh()
    },
    onError: failed,
  })
  const on = !person.banned

  return (
    <section
      aria-labelledby={`${roleId}-title`}
      className="overflow-hidden rounded-[10px] border border-warn-line bg-canvas"
    >
      <div className="grid gap-4 px-[22px] pt-5 pb-[18px]">
        <div>
          <h2 id={`${roleId}-title`} className="mb-1.5 text-[18px] font-semibold">
            Acceso al panel
          </h2>
          <p className="text-muted">
            {on
              ? 'Si lo quita, su sesión se cierra y no puede volver a entrar. Su nombre sigue en sus notas.'
              : 'No puede entrar al panel. Su nombre sigue en sus notas.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <label htmlFor={roleId} className="text-[13px] font-semibold">
            Rol
          </label>
          <select
            id={roleId}
            // eslint-disable-next-line no-restricted-syntax -- saves at once on change, outside a Guardar form (#188)
            className="field w-auto py-2 text-[14px]"
            value={person.role ?? 'guest'}
            disabled={role.isPending}
            onChange={(event) => role.execute({ id: person.id, role: event.target.value as Role })}
          >
            {Object.entries(roleNames).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <span className="text-[13px] text-muted">
            {person.role === 'admin'
              ? 'Todo el panel.'
              : 'Notas y estadísticas; sin Publicidad, Datos del sitio ni Staff.'}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-warn-line bg-warn-soft py-3 pr-4 pl-[22px] text-[13.5px] text-warn-text">
        {on ? (
          <>
            <span>Puede devolverlo cuando quiera.</span>
            <button
              type="button"
              className="btn border-warn bg-warn text-warn-fg"
              onClick={() => setConfirming(true)}
            >
              Quitar acceso
            </button>
          </>
        ) : (
          <>
            <span>Sin acceso.</span>
            <button
              type="button"
              className="btn-ghost"
              disabled={access.isPending}
              onClick={() => access.execute({ id: person.id, on: true })}
            >
              Devolver acceso
            </button>
          </>
        )}
      </div>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`¿Quitar el acceso a ${person.name}?`}
        description="Su sesión se cierra y no puede volver a entrar al panel. Su nombre sigue en sus notas."
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn border-warn bg-warn text-warn-fg"
              disabled={access.isPending}
              onClick={() => access.execute({ id: person.id, on: false })}
            >
              Quitar acceso
            </button>
          </>
        }
      />
    </section>
  )
}
