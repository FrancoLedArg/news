import { notFound } from 'next/navigation'

import { AdminPage } from '@/components/admin/AdminPage'
import { env } from '@/config/env'
import { requireStaff } from '@/lib/auth/requireStaff'

import { PhotoTest } from './PhotoTest'

/**
 * A page to try the photo window in every shape (#175), for its browser test and for designers. Not in production:
 * there the window lives only inside the post form and the ad panel.
 */
export default async function PhotoTestPage() {
  if (env.NODE_ENV === 'production') notFound()
  await requireStaff()
  return (
    <AdminPage title="Prueba de la ventana de foto" crumbs={[{ label: 'Prueba de foto' }]}>
      <PhotoTest />
    </AdminPage>
  )
}
