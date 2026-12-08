'use client'

import { useAction } from 'next-safe-action/hooks'
import { useRouter } from 'next/navigation'
import { useId, useState } from 'react'

import { deleteStaffAction } from '@/actions/staff'
import { Dialog } from '@/components/admin/Dialog'
import { useToast } from '@/components/admin/Toasts'

/**
 * Eliminar persona (#152 board 2B): only for someone with no posts, after a confirm. With posts the button is off
 * and the footer says to take their access instead (#167).
 */
export function DeleteCard({ person }: { person: { id: number; name: string; posts: number } }) {
  const router = useRouter()
  const toast = useToast()
  const titleId = useId()
  const [confirming, setConfirming] = useState(false)
  const remove = useAction(deleteStaffAction, {
    onSuccess: () => {
      toast({ message: 'Persona eliminada.' })
      router.push('/staff')
    },
    onError: ({ error }) => {
      setConfirming(false)
      toast({ message: error.serverError ?? 'No se pudo eliminar.', tone: 'error' })
    },
  })
  const notes = person.posts === 1 ? '1 nota' : `${person.posts} notas`

  return (
    <section
      aria-labelledby={titleId}
      className="overflow-hidden rounded-[10px] border border-danger-line bg-canvas"
    >
      <div className="px-[22px] pt-5 pb-[18px]">
        <h2 id={titleId} className="mb-1.5 text-[18px] font-semibold">
          Eliminar persona
        </h2>
        <p className="text-muted">Se borra para siempre. No se puede deshacer.</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-danger-line bg-danger-soft py-3 pr-4 pl-[22px] text-[13.5px] text-danger-text">
        <span>
          {person.posts > 0
            ? `Tiene ${notes} con su firma. Para quitarle la entrada, quite su acceso.`
            : 'No tiene notas. Se pide confirmación.'}
        </span>
        <button
          type="button"
          className="btn border-danger bg-danger text-danger-fg"
          disabled={person.posts > 0}
          onClick={() => setConfirming(true)}
        >
          Eliminar
        </button>
      </div>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`¿Eliminar a ${person.name}?`}
        description="Se borra para siempre. No se puede deshacer."
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn border-danger bg-danger text-danger-fg"
              disabled={remove.isPending}
              onClick={() => remove.execute({ id: person.id })}
            >
              Eliminar
            </button>
          </>
        }
      />
    </section>
  )
}
