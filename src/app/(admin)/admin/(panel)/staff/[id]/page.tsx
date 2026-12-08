import { notFound } from 'next/navigation'

import { saveStaffAction } from '@/actions/staff'
import { StaffForm } from '@/components/admin/StaffForm'
import { requireStaff } from '@/lib/auth/requireStaff'
import { staffMember } from '@/utils/db/staff'
import { modifiedLabel } from '@/utils/modifiedLabel'

import { AccessCard } from './AccessCard'
import { DeleteCard } from './DeleteCard'

/** A person's page (#152 board 2B): Nombre, Correo, then the Acceso and Eliminar cards, not on your own page. */
export default async function StaffPersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireStaff({ user: ['update'] })
  const id = Number((await params).id)
  const person = Number.isSafeInteger(id) ? await staffMember(id) : null
  if (!person) notFound()
  const yours = Number(user.id) === person.id

  return (
    <StaffForm
      staff={person}
      save={saveStaffAction}
      title={person.name}
      crumbs={[{ label: 'Staff', href: '/staff' }, { label: person.name }]}
      back={{ label: 'Volver a Staff', href: '/staff' }}
      modified={modifiedLabel(person.updatedAt, new Date())}
    >
      {!yours && (
        <>
          <AccessCard person={person} />
          <DeleteCard person={person} />
        </>
      )}
    </StaffForm>
  )
}
