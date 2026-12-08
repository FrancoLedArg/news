import { AdminPage } from '@/components/admin/AdminPage'

/** What a page shows when the role lacks its permission (requireStaff → forbidden(), #167). */
export default function Forbidden() {
  return (
    <AdminPage title="Sin permiso" crumbs={[{ label: 'Sin permiso' }]}>
      <p className="text-muted">Su cuenta no tiene permiso para ver esta página.</p>
    </AdminPage>
  )
}
