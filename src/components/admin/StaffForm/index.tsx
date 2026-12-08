'use client'

import { useRouter } from 'next/navigation'
import { type ReactNode, useId } from 'react'

import type { saveStaffAction } from '@/actions/staff'
import { AdminPage } from '@/components/admin/AdminPage'
import { useAdminForm } from '@/hooks/useAdminForm'
import { staffFormSchema } from '@/utils/staffForm'

/**
 * A person's page, Nuevo Staff and Mi cuenta (#152 board 2B, #181): the name with "Modificado hace …" under it,
 * Guardar on its right, then Nombre and Correo. `children` (the Acceso and Eliminar cards) sit under the fields and
 * never save the fields. Unsaved fields make the admin's links ask before leaving.
 */
export function StaffForm({
  staff,
  save,
  title,
  crumbs,
  back,
  modified,
  children,
}: {
  staff?: { id: number; name: string; email: string }
  /** saveStaffAction, or saveAccountAction (same input and result). */
  save: typeof saveStaffAction
  title: string
  crumbs: { label: string; href?: string }[]
  back?: { label: string; href: string }
  /** "Modificado hace …", written by the server. */
  modified?: string
  children?: ReactNode
}) {
  const router = useRouter()
  const formId = useId()
  const { form, action, handleSubmitWithAction } = useAdminForm(save, staffFormSchema, {
    defaultValues: { id: staff?.id, name: staff?.name ?? '', email: staff?.email ?? '' },
    onSaved: (data) => {
      if (!staff && data) {
        router.replace(`/staff/${data.id}`)
        return 'Persona agregada.'
      }
      router.refresh()
      return 'Cambios guardados.'
    },
  })
  const { errors } = form.formState

  const field = (name: 'name' | 'email', label: string, type = 'text') => {
    const error = errors[name]?.message
    return (
      <div className="grid gap-1.5">
        <label htmlFor={`${formId}-${name}`} className="text-[13px] font-semibold">
          {label}
        </label>
        <input
          id={`${formId}-${name}`}
          type={type}
          autoComplete={name}
          className="field"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${formId}-${name}-error` : undefined}
          {...form.register(name)}
        />
        {error && (
          <p id={`${formId}-${name}-error`} className="text-[13px] font-medium text-hot-fg">
            {error}
          </p>
        )}
      </div>
    )
  }

  return (
    <AdminPage
      title={title}
      crumbs={crumbs}
      back={back}
      description={modified && <span className="text-[13px]">{modified}</span>}
      actions={
        <button type="submit" form={formId} className="btn" disabled={action.isPending}>
          Guardar
        </button>
      }
    >
      <div className="grid w-full max-w-[760px] gap-[22px]">
        <form id={formId} onSubmit={handleSubmitWithAction} noValidate className="grid gap-[22px]">
          {field('name', 'Nombre')}
          {field('email', 'Correo', 'email')}
        </form>
        {children}
      </div>
    </AdminPage>
  )
}
