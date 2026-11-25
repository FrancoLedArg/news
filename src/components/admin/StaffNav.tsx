'use client'
import { NavGroup, useConfig, useNav, useWindowInfo } from '@payloadcms/ui'
import Link from 'next/link'
import { useEffect } from 'react'

/**
 * Keeps the menu open on a computer. Payload closes it on every page load up to 1440px wide (most laptops), so staff
 * never saw where they were (#70). Tablets and phones keep Payload's closed menu.
 */
export function KeepNavOpen() {
  const { hydrated, setNavOpen } = useNav()
  const {
    breakpoints: { l: laptop, m: tablet },
  } = useWindowInfo()
  useEffect(() => {
    if (!hydrated || tablet) return
    // Child effects run before Payload's own, which closes the menu; open it right after.
    const timer = setTimeout(() => setNavOpen(true), 0)
    return () => clearTimeout(timer)
  }, [hydrated, laptop, tablet, setNavOpen])
  return null
}

/** The menu groups after Contenido (Payload draws that one from the collections): Publicidad, then Ajustes. */
export function StaffNavGroups({ adsMapPath }: { adsMapPath: string }) {
  const {
    config: {
      routes: { admin },
    },
  } = useConfig()
  const link = (path: string, label: string) => (
    <Link className="nav__link" href={`${admin}${path}`} prefetch={false}>
      <span className="nav__link-label">{label}</span>
    </Link>
  )
  return (
    <>
      <NavGroup label="Publicidad">{link(adsMapPath, 'Mapa de publicidad')}</NavGroup>
      <NavGroup label="Ajustes">
        {link('/collections/staff', 'Staff')}
        {link('/globals/readings', 'Clima y dólar')}
      </NavGroup>
    </>
  )
}
