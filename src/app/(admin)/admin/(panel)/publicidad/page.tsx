import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft01Icon, Delete02Icon } from '@hugeicons/core-free-icons'
import type { Metadata } from 'next'

import { AdminLink } from '@/components/admin/AdminLink'
import { AdminPage } from '@/components/admin/AdminPage'
import { requireStaff } from '@/lib/auth/requireStaff'
import { blocksForMap, blocksInTrash } from '@/utils/db/blocks'
import { listDate } from '@/utils/listDate'

import { AdsMap } from './AdsMap'
import { blockName, toAdBlock } from './toAdBlock'
import { TrashTable } from './TrashTable'

export const metadata: Metadata = { title: 'Publicidad' }

const icon = (i: typeof Delete02Icon) => (
  <HugeiconsIcon icon={i} size={16} strokeWidth={1.8} aria-hidden="true" />
)

/** Publicidad (#111): the ads map, or its Papelera as a list (`?estado=papelera`, #170). */
export default async function AdsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await requireStaff({ block: ['manage'] })
  const now = new Date()

  if ((await searchParams).estado === 'papelera') {
    const rows = (await blocksInTrash()).map((row) => ({
      id: row.id,
      name: blockName(row),
      type: row.type,
      location: row.location,
      deleted: listDate(row.deletedAt!, now),
    }))
    return (
      <AdminPage
        title="Papelera"
        crumbs={[{ label: 'Publicidad', href: '/publicidad' }, { label: 'Papelera' }]}
        actions={
          <AdminLink href="/publicidad" className="btn-ghost px-3.5 py-2">
            {icon(ArrowLeft01Icon)}
            Publicidad
          </AdminLink>
        }
      >
        <TrashTable rows={rows} />
      </AdminPage>
    )
  }

  const blocks = (await blocksForMap()).map((row) => toAdBlock(row, now))
  const onMap = blocks.filter((b) => b.state.group !== 'ended')
  const ended = blocks.length - onMap.length

  return (
    <AdminPage
      title="Publicidad"
      crumbs={[{ label: 'Publicidad' }]}
      actions={
        <div className="flex items-center gap-2">
          <AdminLink href="/publicidad?estado=papelera" className="btn-ghost px-3.5 py-2">
            {icon(Delete02Icon)}
            Papelera
          </AdminLink>
          <AdminLink href="/publicidad/terminadas" className="btn-ghost px-3.5 py-2">
            Terminadas ({ended})
          </AdminLink>
        </div>
      }
    >
      <AdsMap
        banner={onMap.filter((b) => b.location === 'banner')}
        side={onMap.filter((b) => b.location === 'side')}
      />
    </AdminPage>
  )
}
