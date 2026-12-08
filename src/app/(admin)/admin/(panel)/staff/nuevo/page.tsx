import { saveStaffAction } from '@/actions/staff'
import { StaffForm } from '@/components/admin/StaffForm'
import { requireStaff } from '@/lib/auth/requireStaff'

/** Nuevo Staff: Nombre and Correo only. The person joins as Invitado with access (#152, #167). */
export default async function NewStaffPage() {
  await requireStaff({ user: ['create'] })
  return (
    <StaffForm
      save={saveStaffAction}
      title="Nuevo Staff"
      crumbs={[{ label: 'Staff', href: '/staff' }, { label: 'Nuevo Staff' }]}
      back={{ label: 'Volver a Staff', href: '/staff' }}
    />
  )
}
