import type { ServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'

import { adsMapPath } from '@/lib/adsMap'
import { endingTodayCount } from '@/lib/blockStatus'
import { openPostsCount } from '@/lib/postStatus'

import { AdminNavClient, type NavGroup } from './AdminNavClient'

/** The admin menu (#103) in place of Payload's: fixed links with icons, two counts, and the staff member's name. */
export async function AdminNav({ payload, user }: ServerProps) {
  const { admin: adminRoute } = payload.config.routes
  const { account, logout } = payload.config.admin.routes
  const url = (path: `/${string}` | '') => formatAdminURL({ adminRoute, path })
  const [openPosts, endingToday] = await Promise.all([
    openPostsCount(payload),
    endingTodayCount(payload, new Date()),
  ])

  const groups: NavGroup[] = [
    {
      links: [
        { label: 'Inicio', icon: 'home', href: url(''), exact: true },
        { label: 'Ver el sitio', icon: 'external', href: '/', newTab: true },
      ],
    },
    {
      title: 'Contenido',
      links: [
        {
          label: 'Notas',
          icon: 'doc',
          href: url('/collections/posts'),
          count: { value: openPosts, label: 'borradores o pendientes' },
        },
        { label: 'Categorías', icon: 'tag', href: url('/collections/categories') },
      ],
    },
    {
      title: 'Sitio',
      links: [
        {
          label: 'Publicidad',
          icon: 'map',
          href: url(adsMapPath),
          count: { value: endingToday, label: 'terminan hoy', alert: true },
        },
        // The statistics page arrives with #138, at this address.
        { label: 'Estadísticas', icon: 'chart', href: url('/estadisticas') },
      ],
    },
    {
      title: 'Ajustes',
      links: [
        { label: 'Staff', icon: 'users', href: url('/collections/staff') },
        { label: 'Datos del sitio', icon: 'cloud', href: url('/globals/readings') },
      ],
    },
  ]

  return (
    <AdminNavClient
      accountHref={url(account ?? '/account')}
      email={user?.email ?? ''}
      groups={groups}
      logoutHref={url(logout ?? '/logout')}
      name={user?.name || user?.email || ''}
    />
  )
}
