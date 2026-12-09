import { notFound } from 'next/navigation'

import { Banner } from '@/components/Banner'
import { PostPage } from '@/components/PostPage'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { env } from '@/config/env'
import { requireStaff } from '@/lib/auth/requireStaff'
import { previewPost } from '@/utils/db/posts'
import { idParam } from '@/utils/dbId'

const barButton = 'px-3 pt-1.5 pb-1 text-[13px] leading-none font-bold tracking-[0.1em] uppercase'

/**
 * Vista previa (#108, board "Preview flow"): the site's post page with the last saved changes on top of what is
 * published, under a yellow bar with "Volver a editar" and "Salir". The visit is not counted.
 */
export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff({ post: ['edit'] })
  const { id } = await params
  const postId = idParam(id)
  const post = postId && (await previewPost(postId))
  if (!post) notFound()

  return (
    <>
      <div
        role="region"
        aria-label="Vista previa"
        className="flex flex-wrap items-center gap-x-[18px] gap-y-2 border-b border-ink bg-marker px-4 py-2.5 text-[15px] text-ink sm:px-10"
      >
        <b className="label text-[13px] tracking-[0.1em]">Vista previa</b>
        <span>Solo el equipo ve esta versión. Así se verá cuando se publique.</span>
        <span className="flex-1" />
        <a href={`/notas/${post.id}`} className={`${barButton} bg-ink text-paper`}>
          Volver a editar
        </a>
        <a href={env.SITE_URL} className={`${barButton} border-[1.5px] border-ink`}>
          Salir
        </a>
      </div>
      {/* shortcut: header, banner and footer links are relative, so here they open on the admin's address. */}
      <SiteHeader />
      <Banner />
      <main>
        <PostPage post={post} countVisit={false} />
      </main>
      <SiteFooter />
    </>
  )
}
