'use client'

import { Button, useModal } from '@payloadcms/ui'

/** The Eliminar card. Its button opens Payload's own delete box, which its "⋯" menu keeps mounted as `delete-<id>`. */
export function StaffDeleteButton({ id, posts }: { id: number | string; posts: number }) {
  const { openModal } = useModal()
  return (
    <section className="staff-card staff-card--danger">
      <div className="staff-card__body">
        <h2 className="staff-card__title">Eliminar persona</h2>
        <p>Se borra para siempre. No se puede deshacer.</p>
      </div>
      <div className="staff-card__footer">
        <span>
          {posts > 0
            ? `Tiene ${posts} ${posts === 1 ? 'nota' : 'notas'} con su firma. Para quitarle la entrada, quite su acceso.`
            : 'No tiene notas. Se pide confirmación.'}
        </span>
        <Button
          className="staff-card__button"
          disabled={posts > 0}
          margin={false}
          onClick={() => openModal(`delete-${id}`)}
        >
          Eliminar
        </Button>
      </div>
    </section>
  )
}
