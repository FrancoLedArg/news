import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { adsMapPath } from '@/lib/adsMap'
import { daysUntil, endsLabel, timeZone } from '@/lib/blockStatus'

const day = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone }).format
const dayMs = 864e5

/** Staff's start page (#70): write a new post, keep writing a draft, recent posts, and ads ending this week. */
export async function StaffHome({ initPageResult }: AdminViewServerProps) {
  const { payload, user } = initPageResult.req
  const admin = payload.config.routes.admin
  // Payload doesn't protect custom views.
  if (!user) redirect(`${admin}/login`)

  const now = new Date()
  const [drafts, published, ads] = await Promise.all([
    payload.find({
      collection: 'posts',
      draft: true,
      where: { _status: { equals: 'draft' } },
      sort: '-updatedAt',
      limit: 5,
      depth: 0,
    }),
    payload.find({
      collection: 'posts',
      where: { _status: { equals: 'published' } },
      sort: '-publishedAt',
      limit: 5,
      depth: 0,
    }),
    // A wide window, then exact Argentina days below.
    payload.find({
      collection: 'blocks',
      where: {
        type: { equals: 'ad' },
        active: { equals: true },
        endDate: {
          greater_than_equal: new Date(now.getTime() - 2 * dayMs).toISOString(),
          less_than_equal: new Date(now.getTime() + 9 * dayMs).toISOString(),
        },
      },
      sort: 'endDate',
      depth: 0,
      pagination: false,
    }),
  ])
  const ending = ads.docs
    .map((b) => ({ block: b, days: daysUntil(new Date(b.endDate as string), now) }))
    .filter(({ days }) => days >= 0 && days <= 7)
  const post = (id: number) => `${admin}/collections/posts/${id}`

  return (
    <Gutter className="staff-home">
      <h1>Hola, {user.name || 'equipo'}</h1>
      <Link
        className="btn btn--style-primary btn--size-large staff-home__write"
        href={`${admin}/collections/posts/create`}
      >
        Escribir una nota nueva
      </Link>
      <div className="staff-home__grid">
        <HomeList
          title="Seguí escribiendo"
          empty="No hay borradores."
          rows={drafts.docs.map((d) => ({
            href: post(d.id),
            label: d.title || '(sin título)',
            meta: `Borrador · ${day(new Date(d.updatedAt))}`,
          }))}
        />
        <HomeList
          title="Publicadas hace poco"
          empty="Todavía no hay notas publicadas."
          rows={published.docs.map((d) => ({
            href: post(d.id),
            label: d.title,
            meta: d.publishedAt ? day(new Date(d.publishedAt)) : '',
          }))}
        />
        <HomeList
          title="Publicidad que vence esta semana"
          empty="Ningún aviso vence en los próximos 7 días."
          rows={ending.map(({ block, days }) => ({
            href: `${admin}/collections/blocks/${block.id}`,
            label: block.title || 'Aviso',
            meta: endsLabel(days),
          }))}
          footer={{ label: 'Ver el mapa de publicidad', href: `${admin}${adsMapPath}` }}
        />
      </div>
    </Gutter>
  )
}

function HomeList({
  title,
  empty,
  rows,
  footer,
}: {
  title: string
  empty: string
  rows: { href: string; label: string; meta: string }[]
  footer?: { label: string; href: string }
}) {
  return (
    <section className="staff-home__list" aria-label={title}>
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <p className="staff-home__empty">{empty}</p>
      ) : (
        <ul>
          {rows.map((r) => (
            <li key={r.href}>
              <Link href={r.href}>{r.label}</Link>
              <span>{r.meta}</span>
            </li>
          ))}
        </ul>
      )}
      {footer && (
        <Link href={footer.href} className="staff-home__footer">
          {footer.label}
        </Link>
      )}
    </section>
  )
}
