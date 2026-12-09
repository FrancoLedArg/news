import { type PostState, postStateNames } from '@/utils/postState'

// Same shape for all three, tinted grey, amber and green (#105).
const tints: Record<PostState, string> = {
  borrador: 'bg-chip text-fg',
  pendiente: 'bg-warn text-warn-fg',
  publicada: 'bg-ok text-ok-fg',
}

/** The Estado pill. */
export function StatePill({ state }: { state: PostState }) {
  return (
    <span
      className={`inline-flex rounded-full px-[11px] py-[5px] text-[12.5px] leading-none font-semibold whitespace-nowrap ${tints[state]}`}
    >
      {postStateNames[state]}
    </span>
  )
}
