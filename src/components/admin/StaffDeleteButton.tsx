'use client'

import { Button, useModal } from '@payloadcms/ui'

/** Opens Payload's own delete box, which its "⋯" menu keeps mounted as `delete-<id>`. */
export function StaffDeleteButton({ id, posts }: { id: number | string; posts: number }) {
  const { openModal } = useModal()
  return (
    <div className="field-type">
      <Button
        buttonStyle="secondary"
        disabled={posts > 0}
        margin={false}
        onClick={() => openModal(`delete-${id}`)}
      >
        Eliminar
      </Button>
      <div className="field-description">
        {posts > 0
          ? `Tiene ${posts} ${posts === 1 ? 'nota' : 'notas'} con su firma. Para quitarle la entrada, apague el Acceso.`
          : 'No tiene notas. Se pide confirmación.'}
      </div>
    </div>
  )
}
