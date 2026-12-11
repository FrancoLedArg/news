import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import * as z from 'zod'

import { staffSession } from '@/lib/auth/requireStaff'
import { safeRedirect } from '@/utils/adminUrl'

import { LoginForm } from './_components/LoginForm'

export const metadata: Metadata = { title: 'Ingresar' }

const params = z.object({
  redirect: z.string().optional().catch(undefined),
  link: z.string().optional().catch(undefined),
})

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { redirect: asked, link } = params.parse(await searchParams)
  // Only a path on the admin: a crafted ?redirect= to another site lands on the start screen.
  const next = safeRedirect(asked)
  // ?link: the emailed link opened this page; its code is in the #fragment, which only the browser sees.
  const linking = link !== undefined
  // A link opened while logged in still logs in, so its code is used up and leaves the address bar.
  if (!linking && (await staffSession())) redirect(next)

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <LoginForm next={next} linking={linking} />
    </main>
  )
}
