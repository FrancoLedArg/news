'use client'

import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import {
  ArrowDown01Icon,
  Cancel01Icon,
  ChartColumnIcon,
  CloudIcon,
  ComputerIcon,
  Home01Icon,
  LinkSquare02Icon,
  Logout03Icon,
  MapsIcon,
  Menu01Icon,
  Moon02Icon,
  News01Icon,
  Sun03Icon,
  Tag01Icon,
  UserGroupIcon,
  UserIcon,
} from '@hugeicons/core-free-icons'
import { usePathname } from 'next/navigation'
import { useTheme } from 'next-themes'
import { useEffect, useRef, useState } from 'react'

import { signOut } from '@/actions/signOut'
import { AdminLink } from '@/components/admin/AdminLink'
import { can, type Permissions } from '@/lib/auth/permissions'

type Item = { label: string; href: string; icon: IconSvgElement; needs?: Permissions }

/** The menu (#103 option 3, #170 app-sidebar-1). A link shows only when the role has what its page asks for (#167). */
const groups: { label?: string; items: Item[] }[] = [
  { items: [{ label: 'Inicio', href: '/', icon: Home01Icon }] },
  {
    label: 'Contenido',
    items: [
      { label: 'Notas', href: '/notas', icon: News01Icon, needs: { post: ['edit'] } },
      // A guest creates categories only from the post form, so the list (edit, delete) is not theirs.
      { label: 'Categorías', href: '/categorias', icon: Tag01Icon, needs: { category: ['edit'] } },
    ],
  },
  {
    label: 'Sitio',
    items: [
      { label: 'Publicidad', href: '/publicidad', icon: MapsIcon, needs: { block: ['manage'] } },
      {
        label: 'Estadísticas',
        href: '/estadisticas',
        icon: ChartColumnIcon,
        needs: { stats: ['see'] },
      },
    ],
  },
  {
    label: 'Ajustes',
    items: [
      { label: 'Staff', href: '/staff', icon: UserGroupIcon, needs: { user: ['list'] } },
      {
        label: 'Datos del sitio',
        href: '/datos-del-sitio',
        icon: CloudIcon,
        needs: { siteData: ['manage'] },
      },
    ],
  },
]

const themes = [
  { value: 'light', label: 'Claro', icon: Sun03Icon },
  { value: 'dark', label: 'Oscuro', icon: Moon02Icon },
  { value: 'system', label: 'Del sistema', icon: ComputerIcon },
]

const icon = (i: IconSvgElement, size = 18) => (
  <HugeiconsIcon icon={i} size={size} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
)
const isCurrent = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
const navLink =
  'flex items-center gap-2.5 rounded-ui px-2.5 py-2 hover:bg-nav-active aria-[current=page]:bg-nav-active aria-[current=page]:font-semibold aria-[current=page]:text-fg max-lg:py-[11px]'
const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')

export type MenuUser = { name: string; email: string; role?: string | null }
/** The numbers beside Notas (borradores + pendientes, grey) and Publicidad (ads ending today, red) (#103, #141). */
export type MenuCounts = { posts: number; adsEndingToday: number }

/** The admin's side menu: open from 1024 px, a full-screen panel from the ☰ button below that (#103). */
export function Sidebar({
  user,
  siteUrl,
  counts,
}: {
  user: MenuUser
  siteUrl: string
  counts: MenuCounts
}) {
  const badges: Record<string, { n: number; hot?: boolean }> = {
    '/notas': { n: counts.posts },
    '/publicidad': { n: counts.adsEndingToday, hot: true },
  }
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const visible = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => !item.needs || can(user.role, item.needs)),
    }))
    .filter((g) => g.items.length > 0)
  const section = visible.flatMap((g) => g.items).find((item) => isCurrent(pathname, item.href))

  // A link opens its page: the phone panel closes.
  const [shownFor, setShownFor] = useState(pathname)
  if (shownFor !== pathname) {
    setShownFor(pathname)
    setOpen(false)
  }

  // The phone panel, from app-sidebar-1: focus inside, Tab stays inside, Esc closes and goes back to ☰.
  useEffect(() => {
    if (!open) return
    const panel = panelRef.current
    const items = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>('button, [href], [tabindex]:not([tabindex="-1"])') ??
          [],
      )
    items()[0]?.focus({ preventScroll: true })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus({ preventScroll: true })
        return
      }
      if (event.key !== 'Tab') return
      const all = items()
      const [first, last] = [all[0], all[all.length - 1]]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus({ preventScroll: true })
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus({ preventScroll: true })
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  const body = (phone: boolean) => (
    <>
      <div className="flex items-center justify-between px-1.5">
        <span className="logo text-[18px]">BOTICA</span>
        {phone && (
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={() => {
              setOpen(false)
              triggerRef.current?.focus({ preventScroll: true })
            }}
            className="grid size-10 cursor-pointer place-items-center rounded-ui hover:bg-nav-active"
          >
            {icon(Cancel01Icon, 20)}
          </button>
        )}
      </div>
      <div className="grid gap-4">
        {visible.map((group, i) => (
          <div key={group.label ?? 'inicio'} className="grid gap-0.5">
            {group.label && (
              <p className="px-2.5 pb-1 text-[11px] tracking-[0.08em] text-nav-muted uppercase">
                {group.label}
              </p>
            )}
            <ul className="grid gap-0.5">
              {group.items.map((item) => (
                <li key={item.href}>
                  <AdminLink
                    href={item.href}
                    aria-current={isCurrent(pathname, item.href) ? 'page' : undefined}
                    className={navLink}
                  >
                    {icon(item.icon)}
                    <span className="flex-1">{item.label}</span>
                    {badges[item.href]?.n > 0 && (
                      <span
                        className={`rounded-full px-[7px] py-px text-[11.5px] font-bold tabular-nums ${badges[item.href].hot ? 'bg-hot text-hot-fg' : 'bg-chip text-fg'}`}
                      >
                        {badges[item.href].n}
                      </span>
                    )}
                  </AdminLink>
                </li>
              ))}
              {i === 0 && (
                <li>
                  {/* The public site, in a new tab. */}
                  <a href={siteUrl} target="_blank" rel="noreferrer" className={navLink}>
                    {icon(LinkSquare02Icon)}
                    <span className="flex-1">Ver el sitio</span>
                  </a>
                </li>
              )}
            </ul>
          </div>
        ))}
      </div>
      <UserMenu user={user} />
    </>
  )

  return (
    <>
      <nav
        aria-label="Menú del panel"
        className="sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col gap-[18px] overflow-y-auto border-r border-line bg-nav px-3.5 pt-5 pb-3.5 text-nav-fg lg:flex"
      >
        {body(false)}
      </nav>

      <div className="flex items-center gap-2.5 border-b border-line px-3 py-2.5 lg:hidden">
        <button
          ref={triggerRef}
          type="button"
          aria-label="Abrir menú"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="grid size-10 cursor-pointer place-items-center rounded-ui border border-line"
        >
          {icon(Menu01Icon, 20)}
        </button>
        <span
          className="logo grid size-[26px] place-items-center p-0 text-[14px]"
          aria-hidden="true"
        >
          B
        </span>
        <b className="flex-1 text-[16px]">{section?.label ?? 'Panel'}</b>
      </div>

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Menú"
          className="fixed inset-0 z-40 lg:hidden"
        >
          <nav
            aria-label="Menú del panel"
            className="flex h-full flex-col gap-[18px] overflow-y-auto bg-nav px-[18px] pt-[18px] pb-[22px] text-[16px] text-nav-fg"
          >
            {body(true)}
          </nav>
        </div>
      )}
    </>
  )
}

/** The name at the bottom of the menu; a click opens Mi cuenta, Tema and Salir (#103, #170). */
function UserMenu({ user }: { user: MenuUser }) {
  const [open, setOpen] = useState(false)
  const { theme, setTheme } = useTheme()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const close = (restoreFocus: boolean) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true })
  }

  // From app-sidebar-1: a click outside or Esc closes; arrows, Home and End move between the items.
  useEffect(() => {
    if (!open) return
    const items = () =>
      Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])
    items()[0]?.focus({ preventScroll: true })
    const onPointerDown = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const all = items()
      const index = all.indexOf(document.activeElement as HTMLElement)
      const move = (to: number) => {
        event.preventDefault()
        all[(to + all.length) % all.length]?.focus({ preventScroll: true })
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        close(true)
      } else if (event.key === 'ArrowDown') move(index + 1)
      else if (event.key === 'ArrowUp') move(index - 1)
      else if (event.key === 'Home') move(0)
      else if (event.key === 'End') move(all.length - 1)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open])

  const item =
    'flex w-full cursor-pointer items-center gap-2.5 rounded-ui px-2.5 py-2 text-left hover:bg-nav-active'

  return (
    <div ref={rootRef} className="relative mt-auto">
      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Su cuenta"
          className="absolute right-1.5 bottom-[calc(100%+6px)] left-1.5 z-30 grid gap-0.5 rounded-[10px] border border-line bg-pop p-1.5 text-fg shadow-[0_10px_30px_var(--shadow)]"
        >
          <AdminLink href="/cuenta" role="menuitem" className={item} onClick={() => setOpen(false)}>
            {icon(UserIcon, 16)}
            Mi cuenta
          </AdminLink>
          <div role="group" aria-label="Tema" className="grid gap-0.5 border-y border-line py-1">
            <p
              className="px-2.5 pt-1 text-[11px] tracking-[0.08em] text-muted uppercase"
              aria-hidden="true"
            >
              Tema
            </p>
            {themes.map((t) => (
              <button
                key={t.value}
                type="button"
                role="menuitemradio"
                aria-checked={theme === t.value}
                onClick={() => setTheme(t.value)}
                className={`${item} aria-checked:font-semibold`}
              >
                {icon(t.icon, 16)}
                <span className="flex-1">{t.label}</span>
                {theme === t.value && <span aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
          <form action={signOut}>
            <button type="submit" role="menuitem" className={item}>
              {icon(Logout03Icon, 16)}
              Salir
            </button>
          </form>
        </div>
      )}
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close(false) : setOpen(true))}
        className="flex w-full cursor-pointer items-center gap-2.5 border-t border-line p-2.5 text-left text-[13px] hover:bg-nav-active"
      >
        <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-chip text-[12px] font-bold text-fg">
          {initials(user.name)}
        </span>
        <span className="min-w-0 flex-1 leading-[1.3]">
          <span className="block truncate">{user.name}</span>
          <small className="block truncate text-[12px] text-nav-muted">{user.email}</small>
        </span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={16}
          strokeWidth={1.8}
          aria-hidden="true"
          className={open ? 'rotate-180' : undefined}
        />
      </button>
    </div>
  )
}
