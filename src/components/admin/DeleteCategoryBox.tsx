'use client'
import { Button, ConfirmationModal, SelectInput, toast, useConfig, useModal } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

type Props = {
  id: number
  name: string
  slug: string
  /** Posts that use it, drafts included, each once. */
  total: number
  /** For each other category, how many of those posts already have it. */
  alsoIn: Record<number, number>
  others: { id: number; name: string }[]
}

const modalSlug = 'delete-category'
const fmt = (n: number) => n.toLocaleString('es-AR')

/** "Eliminar" and its box: a plain confirm, or, when posts use it, where to move them first (#110). */
export function DeleteCategoryBox({ id, name, slug, total, alsoIn, others }: Props) {
  const { openModal } = useModal()
  const router = useRouter()
  const { config } = useConfig()
  const [moveTo, setMoveTo] = useState(others[0]?.id)
  const target = others.find((c) => c.id === moveTo)
  const already = moveTo === undefined ? 0 : (alsoIn[moveTo] ?? 0)
  const moving = total - already

  const onConfirm = async () => {
    const res = await fetch(
      `${config.serverURL}${config.routes.api}/categories/${id}/move-and-delete`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(total > 0 ? { moveTo } : {}),
      },
    )
    if (!res.ok) {
      const body = await res.json().catch(() => null)
      toast.error(body?.errors?.[0]?.message ?? 'No se pudo eliminar la categoría.')
      return
    }
    toast.success(`${name} se eliminó.`)
    router.push(`${config.routes.admin}/collections/categories`)
  }

  return (
    <>
      <Button buttonStyle="secondary" size="medium" onClick={() => openModal(modalSlug)}>
        Eliminar
      </Button>
      <ConfirmationModal
        modalSlug={modalSlug}
        heading={`¿Eliminar ${name}?`}
        cancelLabel="Cancelar"
        confirmLabel={total > 0 ? 'Pasar y eliminar' : 'Eliminar'}
        confirmingLabel="Eliminando…"
        onConfirm={onConfirm}
        body={
          total === 0 ? (
            <p>No tiene notas. Deja de verse en el menú.</p>
          ) : (
            <div className="delete-category">
              <p>
                Tiene {fmt(total)} {total === 1 ? 'nota' : 'notas'}, borradores incluidos.
              </p>
              <SelectInput
                path="moveTo"
                name="moveTo"
                label="Pasar las notas a"
                options={others.map((c) => ({ label: c.name, value: String(c.id) }))}
                value={moveTo === undefined ? undefined : String(moveTo)}
                onChange={(option) =>
                  !Array.isArray(option) && option && setMoveTo(Number(option.value))
                }
                isClearable={false}
              />
              {target && (
                <>
                  <p>
                    {moving > 0 &&
                      `${fmt(moving)} ${moving === 1 ? 'nota pasa' : 'notas pasan'} a ${target.name}. `}
                    {already > 0 &&
                      `${fmt(already)} ${already === 1 ? 'ya está' : 'ya están'} en ${target.name}: solo ${already === 1 ? 'pierde' : 'pierden'} ${name}.`}
                  </p>
                  <p>
                    La dirección /categoria/{slug} pasa a llevar a {target.name}.
                  </p>
                </>
              )}
            </div>
          )
        }
      />
    </>
  )
}
