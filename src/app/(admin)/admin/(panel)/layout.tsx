import type { ReactNode } from 'react'

import { LeaveGuardProvider } from '@/components/admin/AdminLink'
import { ToastProvider } from '@/components/admin/Toasts'
import { env } from '@/config/env'
import { requireStaff } from '@/lib/auth/requireStaff'
import { adCounts } from '@/utils/blockStatus'
import { blockRuns } from '@/utils/db/blocks'
import { openPostsCount } from '@/utils/db/posts'

import { Sidebar } from './Sidebar'

/**
 * The admin's shell: the menu, the toasts and the unsaved-changes guard around every page but the login. Layouts
 * don't run again on every click, so each page still calls requireStaff itself (#167).
 */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { user } = await requireStaff()
  // shortcut: layouts don't run again on every click, so the counts refresh on a reload or after a save; read them
  // in a client part that polls or listens if staff need them live.
  const [posts, blocks] = await Promise.all([openPostsCount(), blockRuns()])

  return (
    <ToastProvider>
      <LeaveGuardProvider>
        <div className="min-h-dvh lg:flex">
          <Sidebar
            user={{ name: user.name, email: user.email, role: user.role }}
            siteUrl={env.SITE_URL}
            counts={{ posts, adsEndingToday: adCounts(blocks, new Date()).endsToday }}
          />
          <main className="flex min-w-0 flex-1 flex-col">{children}</main>
        </div>
      </LeaveGuardProvider>
    </ToastProvider>
  )
}
