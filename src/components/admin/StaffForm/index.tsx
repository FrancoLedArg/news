'use client'

import { useRouter } from 'next/navigation'
import { type ReactNode, useId } from 'react'

import type { saveStaffAction } from '@/actions/staff'
import { AdminForm } from '@/components/admin/AdminForm'
import { AdminPage } from '@/components/admin/AdminPage'
import { Field, Input } from '@/components/admin/Field'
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
        <AdminForm
          form={form}
          onSubmit={handleSubmitWithAction}
          id={formId}
          className="grid gap-[22px]"
        >
          <Field name="name" label="Nombre">
            <Input autoComplete="name" />
          </Field>
          <Field name="email" label="Correo">
            <Input type="email" autoComplete="email" />
          </Field>
        </AdminForm>
        {children}
      </div>
    </AdminPage>
  )
}
