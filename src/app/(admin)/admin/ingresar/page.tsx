import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import * as z from 'zod'

import { staffSession } from '@/lib/auth/requireStaff'
import { safeRedirect } from '@/utils/adminUrl'

import { LoginForm } from './LoginForm'

export const metadata: Metadata = { title: 'Ingresar' }

const params = z.object({
  redirect: z.string().optional().catch(undefined),
  enlace: z.string().optional().catch(undefined),
})

/** The email login (ADR 0017), option 1 "Centred" of #103, built from authentication-4 → authentication-6. */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { redirect: asked, enlace } = params.parse(await searchParams)
  // ?redirect= is the admin page the person was trying to open (set by requireStaff), so the login takes them back
  // there. Only a path on the admin: a crafted ?redirect= to another site lands on the start screen.
  const next = safeRedirect(asked)
  // ?enlace: the emailed link opened this page (its code is in the #fragment, which only the browser sees).
  const linking = enlace !== undefined
  // A link opened while logged in still logs in, so its code is used up and leaves the address bar.
  if (!linking && (await staffSession())) redirect(next)

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <LoginForm next={next} linking={linking} />
    </main>
  )
}
