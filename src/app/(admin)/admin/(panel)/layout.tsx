import type { ReactNode } from 'react'

import { LeaveGuardProvider } from '@/components/admin/AdminLink'
import { ToastProvider } from '@/components/admin/Toasts'
import { env } from '@/config/env'
import { requireStaff } from '@/lib/auth/requireStaff'

import { Sidebar } from './Sidebar'

/**
 * The admin's shell: the menu, the toasts and the unsaved-changes guard around every page but the login. Layouts
 * don't run again on every click, so each page still calls requireStaff itself (#167).
 */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { user } = await requireStaff()

  return (
    <ToastProvider>
      <LeaveGuardProvider>
        <div className="min-h-dvh lg:flex">
          <Sidebar
            user={{ name: user.name, email: user.email, role: user.role }}
            siteUrl={env.SITE_URL}
          />
          <main className="flex min-w-0 flex-1 flex-col">{children}</main>
        </div>
      </LeaveGuardProvider>
    </ToastProvider>
  )
}
