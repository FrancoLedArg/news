import { Image01Icon } from '@hugeicons/core-free-icons'

import { Icon } from '@/components/admin/Icon'

/** The Imagen column: the cover, small, or a dashed box without one. */
export function CoverThumb({ src }: { src: string | null }) {
  return src ? (
    <img src={src} alt="" className="block h-9 w-16 rounded-[4px] bg-chip object-cover" />
  ) : (
    <span
      title="Sin imagen"
      className="grid h-9 w-16 place-items-center rounded-[4px] border-[1.5px] border-dashed border-field-line text-muted"
    >
      <Icon icon={Image01Icon} size={14} />
    </span>
  )
}
