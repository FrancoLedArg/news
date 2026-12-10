'use client'

import { HugeiconsIcon } from '@hugeicons/react'
import { Delete02Icon } from '@hugeicons/core-free-icons'
import { useRouter } from 'next/navigation'
import { useAction } from 'next-safe-action/hooks'
import { useId, useState } from 'react'

import { deleteCategoryAction } from '@/actions/categories'
import { Dialog } from '@/components/admin/Dialog'
import { useToast } from '@/components/admin/Toasts'

type Props = {
  category: {
    id: number
    name: string
    slug: string
    posts: number
    shared: Record<number, number>
  }
  /** Where its posts can go, A to Z. */
  others: { id: number; name: string }[]
}

const notes = (n: number) => (n === 1 ? '1 nota' : `${n.toLocaleString('es-AR')} notas`)

/**
 * Eliminar and its box (#110). No posts: a simple confirm. With posts: "Pasar las notas a" another category, then
 * "Pasar y eliminar"; the chosen one replaces this one in every post, and this one's address leads there.
 */
export function DeleteBox({ category, others }: Props) {
  const [open, setOpen] = useState(false)
  const [moveTo, setMoveTo] = useState(others[0]?.id)
  const router = useRouter()
  const toast = useToast()
  const selectId = useId()
  const { execute, isPending } = useAction(deleteCategoryAction, {
    onSuccess: () => {
      setOpen(false)
      toast({ message: 'Categoría eliminada' })
      router.push('/categorias')
    },
    onError: ({ error }) =>
      toast({
        message: error.serverError ?? 'No se pudo eliminar. Intente de nuevo.',
        tone: 'error',
      }),
  })

  const { name, posts } = category
  const target = others.find((o) => o.id === moveTo)
  const already = target ? (category.shared[target.id] ?? 0) : 0
  const cancel = (
    <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
      Cancelar
    </button>
  )
  const danger = 'btn border-danger bg-danger text-danger-fg'

  return (
    <>
      <button type="button" className="btn-ghost text-danger-text" onClick={() => setOpen(true)}>
        <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={1.8} aria-hidden="true" />
        Eliminar
      </button>
      {posts === 0 ? (
        <Dialog
          open={open}
          onClose={() => setOpen(false)}
          title={`¿Eliminar ${name}?`}
          description="No tiene notas. Deja de verse en el menú."
          footer={
            <>
              {cancel}
              <button
                type="button"
                className={danger}
                disabled={isPending}
                onClick={() => execute({ id: category.id })}
              >
                Eliminar
              </button>
            </>
          }
        />
      ) : (
        <Dialog
          open={open}
          onClose={() => setOpen(false)}
          title={`¿Eliminar ${name}?`}
          description={`Tiene ${notes(posts)}, borradores incluidos.`}
          footer={
            <>
              {cancel}
              {target && (
                <button
                  type="button"
                  className={danger}
                  disabled={isPending}
                  onClick={() => execute({ id: category.id, moveTo: target.id })}
                >
                  Pasar y eliminar
                </button>
              )}
            </>
          }
        >
          {target ? (
            <>
              <div className="grid gap-[7px]">
                <label htmlFor={selectId} className="text-[13px] font-semibold">
                  Pasar las notas a
                </label>
                <select
                  id={selectId}
                  // eslint-disable-next-line no-restricted-syntax -- a one-field choice in the delete dialog, outside a Guardar form (#188)
                  className="field"
                  value={target.id}
                  onChange={(e) => setMoveTo(Number(e.target.value))}
                >
                  {others.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="leading-[1.45]">
                {posts - already === 1 ? (
                  <>
                    <b>1</b> nota pasa a {target.name}.
                  </>
                ) : (
                  <>
                    <b>{(posts - already).toLocaleString('es-AR')}</b> notas pasan a {target.name}.
                  </>
                )}
                {already > 0 && (
                  <>
                    <br />
                    <b>{already.toLocaleString('es-AR')}</b> ya {already === 1 ? 'está' : 'están'}{' '}
                    en {target.name}: solo {already === 1 ? 'pierde' : 'pierden'} {name}.
                  </>
                )}
              </p>
              <p className="text-[13px] text-muted">
                La dirección /categoria/{category.slug} pasa a llevar a {target.name}.
              </p>
            </>
          ) : (
            <p>No hay otra categoría a la que pasarlas. Cree una primero.</p>
          )}
        </Dialog>
      )}
    </>
  )
}
