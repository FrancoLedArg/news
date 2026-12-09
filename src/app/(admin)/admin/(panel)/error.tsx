'use client'

import { useEffect } from 'react'

import { AdminPage } from '@/components/admin/AdminPage'

/** A page that failed to load, in Spanish inside the menu (#170); the details go to the browser's console. */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error])
  return (
    <AdminPage title="Algo salió mal" crumbs={[{ label: 'Algo salió mal' }]}>
      <p className="text-muted">No se pudo cargar esta página. Intente de nuevo.</p>
      <div>
        <button type="button" className="btn" onClick={() => retry()}>
          Intentar de nuevo
        </button>
      </div>
    </AdminPage>
  )
}
