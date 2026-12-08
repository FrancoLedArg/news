import { HugeiconsIcon } from '@hugeicons/react'
import { Add01Icon } from '@hugeicons/core-free-icons'

import { AdminLink } from '@/components/admin/AdminLink'
import { AdminPage } from '@/components/admin/AdminPage'
import { requireStaff } from '@/lib/auth/requireStaff'
import { readStaff } from '@/utils/db/staff'

import { StaffTable } from './StaffTable'

/** The Staff list (#152 board 1A): title and line on the left, Nuevo Staff on the right, search, then the table. */
export default async function StaffPage() {
  await requireStaff({ user: ['list'] })
  const staff = await readStaff()

  return (
    <AdminPage
      title="Staff"
      crumbs={[{ label: 'Staff' }]}
      description="Las personas que pueden entrar al panel."
      actions={
        <AdminLink href="/staff/nuevo" className="btn">
          <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2.2} aria-hidden="true" />
          Nuevo Staff
        </AdminLink>
      }
    >
      <StaffTable staff={staff.map((s) => ({ ...s, banned: Boolean(s.banned) }))} />
    </AdminPage>
  )
}
