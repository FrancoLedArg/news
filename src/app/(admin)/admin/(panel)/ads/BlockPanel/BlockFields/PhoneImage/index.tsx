import type { PanelImage } from '../../../adBlock'

/** The banner's optional phone image (#168: 320 × 100); without one the site uses the banner's. */
export function PhoneImage({
  image,
  onPick,
  onRemove,
}: {
  image: PanelImage | null
  onPick: () => void
  onRemove: () => void
}) {
  return (
    <div className="grid gap-1.5">
      <span className="text-[13px] font-semibold">Imagen para celulares (opcional)</span>
      {image ? (
        <div className="flex flex-wrap items-end gap-3">
          <img
            src={image.url}
            alt=""
            className="aspect-[320/100] w-[240px] rounded-[3px] bg-chip object-contain"
          />
          <div className="flex gap-2">
            <button type="button" onClick={onPick} className="btn-ghost px-2.5 py-1 text-[13px]">
              Cambiar
            </button>
            <button type="button" onClick={onRemove} className="btn-ghost px-2.5 py-1 text-[13px]">
              Quitar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={onPick}
          className="grid cursor-pointer gap-0.5 rounded-[6px] border border-dashed border-field-line p-3.5 text-center hover:border-fg"
        >
          <span className="font-semibold">Elegir imagen</span>
          <span className="text-[13px] text-muted">
            Medida 320 × 100. Si no hay, se usa la del banner.
          </span>
        </button>
      )}
    </div>
  )
}
