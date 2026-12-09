'use client'

import { Delete02Icon } from '@hugeicons/core-free-icons'
import type { BaseSyntheticEvent, ReactNode } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import type * as z from 'zod'

import { setBlockActiveAction } from '@/actions/blocks'
import { Icon } from '@/components/admin/Icon'
import { photoShapes } from '@/components/admin/PhotoWindow'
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
type BlockForm = UseFormReturn<
  z.input<typeof blockFormSchema>,
  unknown,
  z.output<typeof blockFormSchema>
>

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
 * The drawer's body: first the type picker (a widget only in the side column), then the block's fields, checked by
 * `blockFormSchema` in the browser and again by the action. Desactivar / Activar in the state box saves at once.
 */
export function BlockFields({
  editing: { block, location, before, after },
  form,
  formId,
  onSubmit,
  images,
  pending,
  run,
  onPhoto,
  onRemovePhoneImage,
  onDelete,
}: {
  editing: Editing
  form: BlockForm
  formId: string
  onSubmit: (event?: BaseSyntheticEvent) => Promise<void>
  images: Images
  pending: boolean
  run: ReturnType<typeof useRun>['run']
  onPhoto: (which: 'main' | 'phone') => void
  onRemovePhoneImage: () => void
  onDelete: () => void
}) {
  const toast = useToast()
  const { errors } = form.formState
  const [type, widget, slots, startDate, endDate] = form.watch([
    'type',
    'widget',
    'slots',
    'startDate',
    'endDate',
  ])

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

  type Name = keyof typeof errors
  const id = (name: Name) => `${formId}-${name}`
  const field = (name: Name, label: string, control: ReactNode) => (
    <div className="grid gap-1.5">
      <label htmlFor={id(name)} className="text-[13px] font-semibold">
        {label}
      </label>
      {control}
      {errors[name] && (
        <p id={`${id(name)}-error`} className="text-[13px] font-medium text-hot-fg">
          {errors[name].message}
        </p>
      )}
    </div>
  )
  const props = (name: 'type' | 'name' | 'widget' | 'link' | 'startDate' | 'endDate') => ({
    id: id(name),
    className: 'field',
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${id(name)}-error` : undefined,
    ...form.register(name),
  })
  const days = startDate && endDate && endDate >= startDate ? runDays(startDate, endDate) : 0

  return (
    <form id={formId} noValidate onSubmit={onSubmit} className="grid gap-4">
      {block && <StateBox block={block} onToggle={toggle} pending={pending} />}

      {type === 'widget' ? (
        <>
          {field(
            'widget',
            'Widget',
            <select {...props('widget')}>
              {(Object.keys(widgetNames) as (keyof typeof widgetNames)[]).map((w) => (
                <option key={w} value={w}>
                  {widgetNames[w]}
                </option>
              ))}
            </select>,
          )}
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
            slots={slots ?? 1}
            before={before}
            after={after}
            where={
              (location === 'banner' ? photoShapes.banner : photoShapes.side(slots ?? 1)).where
            }
            error={errors.imageId?.message}
            onPick={() => onPhoto('main')}
            onSlots={(n) => form.setValue('slots', n, { shouldDirty: true })}
          />
          {field(
            'type',
            'Tipo',
            <select {...props('type')}>
              <option value="ad">{typeNames.ad}</option>
              <option value="promo">{typeNames.promo}</option>
            </select>,
          )}
          {field(
            'name',
            type === 'ad' ? 'Anunciante' : 'Nombre (solo lo ve el equipo)',
            <input {...props('name')} />,
          )}
          {field(
            'link',
            'Enlace',
            <input {...props('link')} type="url" inputMode="url" placeholder="https://" />,
          )}
          <div className="grid gap-1.5">
            <div className="grid grid-cols-2 gap-3">
              {field('startDate', 'Desde', <input {...props('startDate')} type="date" />)}
              {field('endDate', 'Hasta', <input {...props('endDate')} type="date" />)}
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
    </form>
  )
}
