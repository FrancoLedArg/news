'use client'

import { useSearchParams } from 'next/navigation'

/** "Volver a editar": the post the admin's Vista previa opened (its `editar` id), or the post list from other pages. */
export function BackToEdit({ className }: { className: string }) {
  const id = useSearchParams().get('editar')
  const href =
    id && /^\d+$/.test(id) ? `/admin/collections/posts/${id}` : '/admin/collections/posts'
  return (
    <a href={href} className={className}>
      Volver a editar
    </a>
  )
}
