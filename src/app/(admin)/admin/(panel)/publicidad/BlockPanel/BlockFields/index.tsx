'use client'

import { Delete02Icon } from '@hugeicons/core-free-icons'
import { useFormContext, useWatch } from 'react-hook-form'
import type * as z from 'zod'

import { setBlockActiveAction } from '@/actions/blocks'
import { Icon } from '@/components/admin/Icon'
import { Field, Input, Select } from '@/components/admin/Field'
import { useToast } from '@/components/admin/Toasts'
import type { useRun } from '@/hooks/useRun'
import { type blockFormSchema, widgetNames } from '@/utils/blockInput'
import { runDays } from '@/utils/blockStatus'

import { type AdBlock, type PanelImage, typeNames } from '../../adBlock'
import type { Editing } from '..'
import { InPlace } from './InPlace'
import { PhoneImage } from './PhoneImage'
import { StateBox } from './StateBox'

type Type = AdBlock['type']
export type Images = { image: PanelImage | null; phoneImage: PanelImage | null }
type BlockForm = z.input<typeof blockFormSchema>

const kinds: Record<Type, string> = {
  ad: 'De un anunciante, con fechas pagadas',
  promo: 'Del propio diario, con o sin fechas',
  widget: 'Clima, Dólar o Más leídas',
}
export const newTitles: Record<Type, string> = {
  ad: 'Nueva publicidad',
  promo: 'Nueva promoción',
  widget: 'Nuevo widget',
}

/**
 * The drawer's body, inside its `AdminForm`: first the type picker (a widget only in the side column), then the
 * block's fields, checked by `blockFormSchema` in the browser and again by the action. Desactivar / Activar in the
 * state box saves at once.
 */
export function BlockFields({
  editing: { block, location, before, after },
  images,
  pending,
  run,
  onPhoto,
  onRemovePhoneImage,
  onDelete,
}: {
  editing: Editing
  images: Images
  pending: boolean
  run: ReturnType<typeof useRun>['run']
  onPhoto: (which: 'main' | 'phone') => void
  onRemovePhoneImage: () => void
  onDelete: () => void
}) {
  const toast = useToast()
  const form = useFormContext<BlockForm>()
  const [type, widget, startDate, endDate] = useWatch({
    control: form.control,
    name: ['type', 'widget', 'startDate', 'endDate'],
  })

  if (!type)
    return (
      <div className="grid gap-2.5">
        <p className="mb-1 text-muted">
          ¿Qué desea agregar en {location === 'side' ? 'la columna lateral' : 'el banner'}?
        </p>
        {(location === 'side'
          ? (['ad', 'promo', 'widget'] as const)
          : (['ad', 'promo'] as const)
        ).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              form.setValue('type', t, { shouldDirty: true })
              if (t === 'widget') form.setValue('widget', 'weather', { shouldDirty: true })
            }}
            className="grid cursor-pointer gap-0.5 rounded-[6px] border border-line px-4 py-3.5 text-left hover:border-fg"
          >
            <b className="font-semibold">{typeNames[t]}</b>
            <span className="text-[13px] text-muted">{kinds[t]}</span>
          </button>
        ))}
      </div>
    )

  const toggle = () =>
    block &&
    run(
      () => setBlockActiveAction({ id: block.id, active: !block.active }),
      () =>
        toast({
          message: block.active
            ? 'Desactivada: ya no se ve en el sitio'
            : 'Activada: vuelve al sitio',
        }),
    )

  const days = startDate && endDate && endDate >= startDate ? runDays(startDate, endDate) : 0

  return (
    <>
      {block && <StateBox block={block} onToggle={toggle} pending={pending} />}

      {type === 'widget' ? (
        <>
          <Field name="widget" label="Widget">
            <Select>
              {(Object.keys(widgetNames) as (keyof typeof widgetNames)[]).map((w) => (
                <option key={w} value={w}>
                  {widgetNames[w]}
                </option>
              ))}
            </Select>
          </Field>
          <p className="text-[13px] text-muted">
            {widget === 'mostRead'
              ? 'Este widget siempre ocupa 2 espacios y no tiene fechas.'
              : 'Este widget siempre ocupa 1 espacio y no tiene fechas.'}
          </p>
        </>
      ) : (
        <>
          <InPlace
            location={location}
            image={images.image}
            before={before}
            after={after}
            onPick={() => onPhoto('main')}
          />
          <Field name="type" label="Tipo">
            <Select>
              <option value="ad">{typeNames.ad}</option>
              <option value="promo">{typeNames.promo}</option>
            </Select>
          </Field>
          <Field name="name" label={type === 'ad' ? 'Anunciante' : 'Nombre (solo lo ve el equipo)'}>
            <Input />
          </Field>
          <Field name="link" label="Enlace">
            <Input type="url" inputMode="url" placeholder="https://" />
          </Field>
          <div className="grid gap-1.5">
            <div className="grid grid-cols-2 gap-3">
              <Field name="startDate" label="Desde">
                <Input type="date" />
              </Field>
              <Field name="endDate" label="Hasta">
                <Input type="date" />
              </Field>
            </div>
            {days > 0 && (
              <p className="text-[13px] text-muted">
                Dura {days} día{days === 1 ? '' : 's'}
              </p>
            )}
          </div>
          {location === 'banner' && (
            <PhoneImage
              image={images.phoneImage}
              onPick={() => onPhoto('phone')}
              onRemove={onRemovePhoneImage}
            />
          )}
        </>
      )}

      {block && (
        <div className="mt-3 flex border-t border-line pt-4">
          <button
            type="button"
            onClick={onDelete}
            className="btn-ghost px-3 py-1.5 text-[13px] text-danger-text hover:bg-danger-soft"
          >
            <Icon icon={Delete02Icon} size={15} />
            Eliminar
          </button>
        </div>
      )}
    </>
  )
}
