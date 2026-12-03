'use client'

import {
  Button,
  ConfirmationModal,
  toast,
  useConfig,
  useDocumentInfo,
  useField,
  useModal,
} from '@payloadcms/ui'
import type { CheckboxFieldClientComponent } from 'payload'

const modalSlug = 'staff-access-off'

/**
 * The Acceso card on a staff member's page (#156). Each button saves Acceso alone at once,
 * so unsaved Nombre or Correo changes still wait for Guardar. Hidden on a new person.
 */
export const StaffAccessCard: CheckboxFieldClientComponent = ({ path }) => {
  const { id, data, setData } = useDocumentInfo()
  const { value, setValue } = useField<boolean>({ path })
  const { openModal } = useModal()
  const { config } = useConfig()
  if (id === undefined) return null
  const on = value !== false

  const save = async (access: boolean) => {
    const res = await fetch(`${config.serverURL}${config.routes.api}/staff/${id}?depth=0`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ access }),
    })
    const body = await res.json().catch(() => null)
    if (!res.ok) {
      toast.error(body?.errors?.[0]?.message ?? 'No se pudo cambiar el acceso.')
      return
    }
    // true: the form takes the saved value without counting it as an unsaved change.
    setValue(access, true)
    // As Payload's own save does, so its stale-data check knows this newer save is ours.
    setData(body.doc)
  }

  return (
    <section className="staff-card staff-card--warning">
      <div className="staff-card__body">
        <h2 className="staff-card__title">Acceso al panel</h2>
        <p>
          {on
            ? 'Si lo quita, su sesión se cierra y no puede volver a entrar. Su nombre sigue en sus notas.'
            : 'No puede entrar al panel. Su nombre sigue en sus notas.'}
        </p>
      </div>
      <div className="staff-card__footer">
        <span>{on ? 'Puede devolverlo cuando quiera.' : 'Sin acceso.'}</span>
        {on ? (
          <Button
            className="staff-card__button"
            margin={false}
            onClick={() => openModal(modalSlug)}
          >
            Quitar acceso
          </Button>
        ) : (
          <Button buttonStyle="secondary" margin={false} onClick={() => save(true)}>
            Devolver acceso
          </Button>
        )}
      </div>
      <ConfirmationModal
        className="staff-card--warning"
        modalSlug={modalSlug}
        heading={`¿Quitar el acceso a ${data?.name ?? ''}?`}
        body={
          <p>
            Su sesión se cierra y no puede volver a entrar al panel. Su nombre sigue en sus notas.
          </p>
        }
        cancelLabel="Cancelar"
        confirmLabel="Quitar acceso"
        confirmingLabel="Quitando…"
        onConfirm={() => save(false)}
      />
    </section>
  )
}
