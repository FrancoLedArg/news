'use client'

import { NavHamburger, NavWrapper } from '@payloadcms/next/client'
import { Link, Popup, PopupList, useNav } from '@payloadcms/ui'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { Icon, type IconName } from './icons'

export type NavLink = {
  label: string
  icon: IconName
  href: string
  /** Active only on this exact address (Inicio, which every other address starts with). */
  exact?: boolean
  newTab?: boolean
  /** Hidden at 0. `alert` makes it red. */
  count?: { value: number; label: string; alert?: boolean }
}
export type NavGroup = { title?: string; links: NavLink[] }

// Payload's own breakpoint: from here up the menu is a column that stays open; below, a full-screen panel.
const wideScreen = '(min-width: 1025px)'

function useKeepNavOpen() {
  const { navOpen, setNavOpen } = useNav()
  const pathname = usePathname()
  const [wide, setWide] = useState(false)

  useEffect(() => {
    const query = window.matchMedia(wideScreen)
    const sync = () => setWide(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])
  // Payload closes the menu below 1440 px; on a laptop it stays open.
  useEffect(() => {
    if (wide && !navOpen) setNavOpen(true)
  }, [wide, navOpen, setNavOpen])
  // The panel closes after a link is followed.
  useEffect(() => {
    if (!window.matchMedia(wideScreen).matches) setNavOpen(false)
  }, [pathname, setNavOpen])
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('')

export function AdminNavClient({
  groups,
  name,
  email,
  accountHref,
  logoutHref,
}: {
  groups: NavGroup[]
  name: string
  email: string
  accountHref: string
  logoutHref: string
}) {
  useKeepNavOpen()
  const pathname = usePathname()
  const isActive = ({ href, exact, newTab }: NavLink) =>
    !newTab && (pathname === href || (!exact && pathname.startsWith(`${href}/`)))

  return (
    <NavWrapper baseClass="nav">
      <nav aria-label="Menú del panel" className="nav__wrap admin-nav">
        <span className="admin-nav__logo">BOTICA</span>
        {groups.map((group, i) => (
          <div className="admin-nav__group" key={i}>
            {group.title && <span className="admin-nav__group-title">{group.title}</span>}
            {group.links.map((link) => (
              <Link
                aria-current={isActive(link) ? 'page' : undefined}
                className="admin-nav__link"
                href={link.href}
                key={link.href}
                prefetch={false}
                {...(link.newTab && { target: '_blank', rel: 'noopener noreferrer' })}
              >
                <Icon name={link.icon} />
                <span className="admin-nav__label">{link.label}</span>
                {link.count && link.count.value > 0 && (
                  <span
                    className={`admin-nav__count${link.count.alert ? ' admin-nav__count--alert' : ''}`}
                    title={`${link.count.value} ${link.count.label}`}
                  >
                    {link.count.value}
                    <span className="admin-nav__sr-only"> {link.count.label}</span>
                  </span>
                )}
              </Link>
            ))}
          </div>
        ))}
        <Popup
          button={
            <span className="admin-nav__me">
              <span aria-hidden="true" className="admin-nav__avatar">
                {initials(name)}
              </span>
              <span className="admin-nav__who">
                {name}
                <small>{email}</small>
              </span>
            </span>
          }
          buttonType="custom"
          caret={false}
          className="admin-nav__me-popup"
          horizontalAlign="left"
          size="fit-content"
          verticalAlign="top"
        >
          <PopupList.ButtonGroup>
            <PopupList.Button href={accountHref}>
              <span className="admin-nav__menu-item">
                <Icon name="user" size={16} /> Mi cuenta
              </span>
            </PopupList.Button>
            <PopupList.Button href={logoutHref}>
              <span className="admin-nav__menu-item">
                <Icon name="logout" size={16} /> Cerrar sesión
              </span>
            </PopupList.Button>
          </PopupList.ButtonGroup>
        </Popup>
      </nav>
      <div className="nav__header">
        <div className="nav__header-content">
          <NavHamburger baseClass="nav" />
        </div>
      </div>
    </NavWrapper>
  )
}
