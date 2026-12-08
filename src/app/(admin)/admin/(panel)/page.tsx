import { AdminPage } from '@/components/admin/AdminPage'
import { requireStaff } from '@/lib/auth/requireStaff'

/** The start screen. Empty until ticket 11 (#183) fills it. */
export default async function StartPage() {
  await requireStaff()
  return <AdminPage title="Inicio" />
}
