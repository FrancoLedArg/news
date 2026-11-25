import Link from 'next/link'
import type { ServerProps } from 'payload'

import { adsMapPath } from '@/lib/adsMap'

/** The ads map's entry in the admin menu, styled like Payload's own links. */
export function AdsMapNavLink({ payload }: ServerProps) {
  return (
    <Link
      className="nav__link"
      href={`${payload.config.routes.admin}${adsMapPath}`}
      prefetch={false}
    >
      <span className="nav__link-label">Mapa de publicidad</span>
    </Link>
  )
}
