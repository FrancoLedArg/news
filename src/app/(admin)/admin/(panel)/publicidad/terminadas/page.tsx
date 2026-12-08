import type { Metadata } from 'next'

import { AdminPage } from '@/components/admin/AdminPage'
import { requireStaff } from '@/lib/auth/requireStaff'
import { blocksForMap } from '@/utils/db/blocks'

import { toAdBlock } from '../toAdBlock'
import { EndedTable } from './EndedTable'

export const metadata: Metadata = { title: 'Terminadas' }

/** Terminadas (#111): ads past their last day and still switched on, kept as a record, newest end first. */
export default async function EndedAdsPage() {
  await requireStaff({ block: ['manage'] })
  const now = new Date()
  const ended = (await blocksForMap())
    .map((row) => toAdBlock(row, now))
    .filter((b) => b.state.group === 'ended')
    .sort((a, b) => (a.endDate < b.endDate ? 1 : -1))

  return (
    <AdminPage
      title="Terminadas"
      crumbs={[{ label: 'Publicidad', href: '/publicidad' }, { label: 'Terminadas' }]}
      back={{ label: 'Volver a Publicidad', href: '/publicidad' }}
      description="Publicidades que ya no se ven en el sitio. Se guardan como registro."
    >
      <EndedTable rows={ended} />
    </AdminPage>
  )
}
