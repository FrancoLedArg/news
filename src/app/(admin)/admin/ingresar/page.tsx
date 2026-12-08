import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { staffSession } from '@/lib/auth/requireStaff'
import { safeRedirect } from '@/utils/adminUrl'

import { LoginForm } from './LoginForm'

export const metadata: Metadata = { title: 'Ingresar' }

/** The email login (ADR 0017), option 1 "Centred" of #103, built from authentication-4 → authentication-6. */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  // Only a path on the admin: a crafted ?redirect= to another site lands on the start screen.
  const next = safeRedirect((await searchParams).redirect)
  if (await staffSession()) redirect(next)

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <LoginForm next={next} />
    </main>
  )
}
