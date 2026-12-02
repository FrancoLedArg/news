import { MinimalTemplate } from '@payloadcms/next/templates'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import { getSafeRedirect } from 'payload/shared'

import { LoginForm } from './LoginForm'

/** The email login screen (#103, option 1 "Centred"), in place of payload-auth's own. */
export function Login({ initPageResult, searchParams }: AdminViewServerProps) {
  const { user, payload } = initPageResult.req
  // Payload's own check: only a path on this site (it also strips the tab/newline tricks).
  const next = getSafeRedirect({
    redirectTo: searchParams?.redirect ?? '',
    fallbackTo: payload.config.routes.admin,
  })
  if (user) redirect(next)

  return (
    <MinimalTemplate className="login">
      <LoginForm next={next} />
    </MinimalTemplate>
  )
}
