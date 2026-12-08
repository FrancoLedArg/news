import type { ReactNode } from 'react'

import { LeaveGuardProvider } from '@/components/admin/AdminLink'
import { ToastProvider } from '@/components/admin/Toasts'
import { env } from '@/config/env'
import { can } from '@/lib/auth/permissions'
import { requireStaff } from '@/lib/auth/requireStaff'
import { waitingPostsCount } from '@/utils/db/posts'

import { Sidebar } from './Sidebar'

/**
 * The admin's shell: the menu, the toasts and the unsaved-changes guard around every page but the login. Layouts
 * don't run again on every click, so each page still calls requireStaff itself (#167).
 */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { user } = await requireStaff()
  // The menu's counts (#103): Notas = borradores + pendientes, the work waiting (#105).
  const counts = { '/notas': can(user.role, { post: ['edit'] }) ? await waitingPostsCount() : 0 }

  return (
    <ToastProvider>
      <LeaveGuardProvider>
        <div className="min-h-dvh lg:flex">
          <Sidebar
            user={{ name: user.name, email: user.email, role: user.role }}
            siteUrl={env.SITE_URL}
            counts={counts}
          />
          <main className="flex min-w-0 flex-1 flex-col">{children}</main>
        </div>
      </LeaveGuardProvider>
    </ToastProvider>
  )
}
