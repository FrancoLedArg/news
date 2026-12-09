import { AdminPage } from '@/components/admin/AdminPage'

/** An admin address with nothing behind it (a deleted post, a mistyped id), inside the menu (#170). */
export default function NotFound() {
  return (
    <AdminPage title="Página no encontrada" crumbs={[{ label: 'Página no encontrada' }]}>
      <p className="text-muted">No existe o ya fue eliminada.</p>
    </AdminPage>
  )
}
