import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowLeft01Icon, Delete02Icon, PlusSignIcon } from '@hugeicons/core-free-icons'
import type { Metadata } from 'next'
import * as z from 'zod'

import { AdminLink } from '@/components/admin/AdminLink'
import { AdminPage } from '@/components/admin/AdminPage'
import { env } from '@/config/env'
import { can } from '@/lib/auth/permissions'
import { requireStaff } from '@/lib/auth/requireStaff'
import { categoriesAZ } from '@/utils/db/categories'
import { imageUrl } from '@/utils/db/images'
import { adminPostsPage } from '@/utils/db/posts'

import { listDate } from '@/utils/listDate'
import { ListTools } from './ListTools'
import { Pager } from './Pager'
import { PostTable } from './PostTable'
import { PostTrash } from './PostTrash'

export const metadata: Metadata = { title: 'Notas' }

// The address is typed by anyone: a wrong value falls back to the whole list.
const filters = z.object({
  q: z.string().max(200).catch(''),
  estado: z
    .enum(['borradores', 'pendientes', 'publicadas', 'papelera'])
    .optional()
    .catch(undefined),
  categoria: z.coerce.number().int().positive().optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(100_000).catch(1),
})

const icon = (i: typeof PlusSignIcon) => (
  <HugeiconsIcon icon={i} size={16} strokeWidth={1.8} aria-hidden="true" />
)

/**
 * Notas (#105 board, option A) and the Papelera (`?estado=papelera`, #170), worked on the server from
 * `?q=&estado=&categoria=&pagina=`.
 */
export default async function PostsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { user } = await requireStaff({ post: ['edit'] })
  const { q, estado, categoria, pagina } = filters.parse(await searchParams)
  const trash = estado === 'papelera'
  const [{ posts, total, perPage }, categories] = await Promise.all([
    adminPostsPage({ page: pagina, q, state: estado, categoryId: trash ? undefined : categoria }),
    trash ? [] : categoriesAZ(),
  ])
  const now = new Date()
  const rows = posts.map((post) => ({
    id: post.id,
    title: post.title,
    state: post.state,
    category: post.category,
    cover: post.cover && imageUrl(post.cover),
    published: post.publishedAt && listDate(post.publishedAt, now),
    deleted: post.deletedAt && listDate(post.deletedAt, now),
    siteUrl: post.live ? new URL(`/nota/${post.slug}`, env.SITE_URL).href : null,
  }))

  const empty = q ? (
    `Ninguna nota coincide con «${q.trim()}».`
  ) : trash ? (
    'La Papelera está vacía.'
  ) : estado || categoria ? (
    'No hay notas con estos filtros.'
  ) : (
    <>
      Todavía no hay notas.{' '}
      <AdminLink href="/notas/nueva" className="font-semibold text-fg underline">
        + Nueva nota
      </AdminLink>
    </>
  )

  return (
    <AdminPage
      title={trash ? 'Papelera' : 'Notas'}
      crumbs={
        trash ? [{ label: 'Notas', href: '/notas' }, { label: 'Papelera' }] : [{ label: 'Notas' }]
      }
      actions={
        trash ? (
          <AdminLink href="/notas" className="btn-ghost px-3.5 py-2">
            {icon(ArrowLeft01Icon)}
            Notas
          </AdminLink>
        ) : (
          <div className="flex items-center gap-2">
            <AdminLink href="/notas?estado=papelera" className="btn-ghost px-3.5 py-2">
              {icon(Delete02Icon)}
              Papelera
            </AdminLink>
            {can(user.role, { post: ['create'] }) && (
              <AdminLink href="/notas/nueva" className="btn px-3.5 py-2">
                {icon(PlusSignIcon)}
                Nueva nota
              </AdminLink>
            )}
          </div>
        )
      }
    >
      <ListTools
        key={trash ? 'tools-papelera' : 'tools-notas'}
        trash={trash}
        categories={categories}
      />
      {trash ? (
        <PostTrash rows={rows} canDelete={can(user.role, { post: ['delete'] })} empty={empty} />
      ) : (
        <PostTable rows={rows} empty={empty} />
      )}
      <Pager
        page={pagina}
        perPage={perPage}
        shown={rows.length}
        total={total}
        params={{ q, estado, categoria }}
      />
    </AdminPage>
  )
}
