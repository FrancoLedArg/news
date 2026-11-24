import Link from 'next/link'

/** The ads map's entry in the admin menu, styled like Payload's own links. */
export function AdsMapNavLink() {
  return (
    <Link className="nav__link" href="/admin/mapa-publicidad" prefetch={false}>
      <span className="nav__link-label">Mapa de publicidad</span>
    </Link>
  )
}
