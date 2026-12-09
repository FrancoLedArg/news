'use client'

import { Alert02Icon, MinusSignIcon, PlusSignIcon } from '@hugeicons/core-free-icons'
import { useId } from 'react'
import { ErrorMessage, useController } from 'react-hook-form'

import { Icon } from '@/components/admin/Icon'
import { photoShapes } from '@/components/admin/PhotoWindow'
import { maxSlots } from '@/utils/blockInput'

import type { AdBlock, PanelImage, Place } from '../../../adBlock'

/**
 * Layout C (#111): the ad drawn in its place, between the blocks above and below it, with Alto beside it. Alto is
 * the form's `slots` field; the image's error is `imageId`'s.
 */
export function InPlace({
  location,
  image,
  before,
  after,
  onPick,
}: {
  location: Place
  image: PanelImage | null
  before?: AdBlock
  after?: AdBlock
  onPick: () => void
}) {
  const {
    field: { value, onChange, ref },
  } = useController<{ slots: number }, 'slots'>({ name: 'slots' })
  const slots = value ?? 1
  const side = location === 'side'
  const altoId = useId()
  const where = (side ? photoShapes.side(slots) : photoShapes.banner).where
  // An image cropped for another height is shown whole, with blank space around it (#168).
  const misfit = side && image && Math.abs(image.width / image.height - 1 / slots) * slots > 0.03
  const ghost = (block: AdBlock | undefined, height: number) =>
    block && (
      <div
        className="grid place-items-center overflow-hidden rounded-[3px] border border-dashed border-ghost text-[11px] whitespace-nowrap text-ghost"
        style={{ height }}
      >
        {block.name}
      </div>
    )
  const art = (
    <div
      className="grid place-items-center overflow-hidden rounded-[3px] bg-chip"
      style={side ? { height: 150 * slots + 12 * (slots - 1) } : { aspectRatio: '970 / 250' }}
    >
      {image ? (
        <img src={image.url} alt="" className="size-full object-contain" />
      ) : (
        <span className="text-[13px] text-muted">Sin imagen</span>
      )}
    </div>
  )
  const actions = (
    <div className="grid justify-items-start gap-2">
      {side && (
        <div className="grid gap-1.5">
          <span className="text-[13px] font-semibold" id={altoId}>
            Alto
          </span>
          <div className="flex items-center gap-2.5" role="group" aria-labelledby={altoId}>
            <button
              type="button"
              ref={ref}
              aria-label="Menos alto"
              disabled={slots <= 1}
              onClick={() => onChange(slots - 1)}
              className="btn-ghost size-8 p-0"
            >
              <Icon icon={MinusSignIcon} />
            </button>
            <b className="min-w-4 text-center text-[16px]" aria-live="polite">
              {slots}
            </b>
            <button
              type="button"
              aria-label="Más alto"
              disabled={slots >= maxSlots}
              onClick={() => onChange(slots + 1)}
              className="btn-ghost size-8 p-0"
            >
              <Icon icon={PlusSignIcon} />
            </button>
            <span className="text-[13px] text-muted">
              {slots === 1 ? 'espacio' : 'espacios'} de la columna
            </span>
          </div>
        </div>
      )}
      <button type="button" onClick={onPick} className="btn-ghost px-2.5 py-1 text-[13px]">
        {image ? 'Cambiar imagen' : 'Elegir imagen'}
      </button>
      <span className="text-[13px] text-muted">{where}</span>
      {misfit && (
        <p className="flex gap-1.5 text-[13px] text-warn-text">
          <Icon icon={Alert02Icon} size={15} />
          La imagen no tiene la forma de este alto: se verá entera, con espacio vacío.
        </p>
      )}
      <ErrorMessage
        name="imageId"
        render={({ message }) => <p className="text-[13px] font-medium text-hot-fg">{message}</p>}
      />
    </div>
  )

  return (
    <div
      className={`flex items-start gap-[18px] rounded-[6px] border border-dashed border-line p-3.5 ${side ? '' : 'flex-col'}`}
    >
      <div className={`grid gap-3 ${side ? 'w-[150px] shrink-0' : 'w-full'}`}>
        {ghost(before, side ? 34 : 22)}
        {art}
        {ghost(after, side ? 34 : 22)}
      </div>
      {actions}
    </div>
  )
}
