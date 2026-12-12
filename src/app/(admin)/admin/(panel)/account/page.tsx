import { notFound } from 'next/navigation'

import { saveAccountAction } from '@/actions/staff'
import { StaffForm } from '@/components/admin/StaffForm'
import { requireStaff } from '@/lib/auth/requireStaff'
import { staffMember } from '@/utils/db/staff'
import { modifiedLabel } from '@/utils/modifiedLabel'

/** Mi cuenta (#148, #181): your own Nombre and Correo. The theme lives in the user menu; no Acceso, no Eliminar. */
export default async function AccountPage() {
  const { user } = await requireStaff()
  const me = await staffMember(Number(user.id))
  if (!me) notFound()

  return (
    <StaffForm
      staff={me}
      save={saveAccountAction}
      title="Mi cuenta"
      crumbs={[{ label: 'Mi cuenta' }]}
      modified={modifiedLabel(me.updatedAt, new Date())}
    />
  )
}
