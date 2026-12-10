'use client'

import { Cancel01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useState } from 'react'
import { useController } from 'react-hook-form'

import { saveCategoryAction } from '@/actions/categories'
import { useField } from '@/components/admin/Field'

export type Category = { id: number; name: string }

/**
 * Categorías (#106): chips in order, the first is the main one ("principal"); a list adds one. "+ Nueva categoría"
 * creates one here, guests too (#167). Its `Field`'s control: the picked ids.
 */
export function CategoryField({
  categories,
  onCreated,
}: {
  categories: Category[]
  onCreated: (category: Category) => void
}) {
  const { name: field, ...control } = useField()
  const {
    field: { value, onChange: onPick, ref },
    fieldState: { invalid },
  } = useController({ name: field })
  const picked: number[] = value
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const byId = new Map(categories.map((c) => [c.id, c]))
  const left = categories.filter((c) => !picked.includes(c.id))

  async function create() {
    setBusy(true)
    const result = await saveCategoryAction({ name, description: '' })
    setBusy(false)
    const message =
      result?.validationErrors?.name?._errors?.[0] ??
      result?.validationErrors?._errors?.[0] ??
      result?.serverError
    if (!result?.data) return setError(message ?? 'No se pudo crear. Intente de nuevo.')
    onCreated({ id: result.data.id, name: name.trim() })
    onPick([...picked, result.data.id])
    setName('')
    setError(undefined)
    setCreating(false)
  }

  return (
    <div className="grid gap-2">
      <div
        aria-invalid={invalid || undefined}
        className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-[6px] border border-field-line bg-canvas px-2 py-1.5 focus-within:border-fg aria-invalid:border-hot-line"
      >
        {picked.map((categoryId, i) => (
          <span
            key={categoryId}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-chip py-1 ps-2 pe-1 text-[13.5px]"
          >
            {byId.get(categoryId)?.name}
            {i === 0 && <span className="text-[12px] text-muted">principal</span>}
            <button
              type="button"
              aria-label={`Quitar ${byId.get(categoryId)?.name}`}
              className="grid size-5 cursor-pointer place-items-center rounded-[3px] text-muted hover:bg-canvas hover:text-fg"
              onClick={() => onPick(picked.filter((c) => c !== categoryId))}
            >
              <HugeiconsIcon icon={Cancel01Icon} size={12} />
            </button>
          </span>
        ))}
        {left.length > 0 && (
          <select
            {...control}
            ref={ref}
            className="min-w-[160px] flex-1 cursor-pointer bg-transparent px-1 py-1 text-[14.5px] text-muted focus:outline-none"
            value=""
            onChange={(e) => onPick([...picked, Number(e.target.value)])}
          >
            <option value="">{picked.length ? 'Agregar otra…' : 'Elegir categorías…'}</option>
            {left.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {creating ? (
        <div className="grid gap-1.5">
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="new-category">
              Nombre de la categoría nueva
            </label>
            <input
              id="new-category"
              // eslint-disable-next-line no-restricted-syntax -- the new category's name, not a post field: `Input` would register it into the post form's values (#188)
              className="field max-w-[320px] py-2"
              placeholder="Nombre de la categoría"
              autoComplete="off"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void create()
                }
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'new-category-error' : undefined}
              autoFocus
            />
            <button type="button" className="btn py-2" disabled={busy} onClick={create}>
              Crear
            </button>
            <button
              type="button"
              className="btn-ghost py-2"
              onClick={() => {
                setCreating(false)
                setError(undefined)
              }}
            >
              Cancelar
            </button>
          </div>
          {error && (
            <p id="new-category-error" className="text-[12.5px] text-hot-fg">
              {error}
            </p>
          )}
        </div>
      ) : (
        <button
          type="button"
          className="cursor-pointer justify-self-start text-[13px] font-medium text-muted hover:text-fg hover:underline"
          onClick={() => setCreating(true)}
        >
          + Nueva categoría
        </button>
      )}
    </div>
  )
}
