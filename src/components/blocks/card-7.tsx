import type { CSSProperties, ReactNode } from 'react'

// React Bits Pro card-7 ("Changelog cards"), cut down to its card frame and caption line, in BOTICA's "Recorte" look
// (round 3, #66): a clipping pasted on the page, ink border, hard ink shadow, the caption as a black tab. The bookmark
// button, author row and sample entries are gone, so it needs no client code.

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

// The frame plus its 6px shadow fills the slot, so framed ads and widgets share both edges.
const frame =
  'relative flex min-h-0 w-[calc(100%-6px)] min-w-0 flex-col border-2 border-ink bg-paper p-2 text-ink shadow-[6px_6px_0_var(--ink)]'
const tab = 'rotulo -mt-2 -ml-2 mb-2 self-start bg-ink px-[7px] py-[3px] text-[12px] text-paper'

type Props = {
  /** The tab at the top, such as "Publicidad". */
  caption?: string
  className?: string
  style?: CSSProperties
  children: ReactNode
}

export default function Card7({ caption, className, style, children }: Props) {
  return (
    <li className={cx(frame, className)} style={style}>
      {caption && <p className={tab}>{caption}</p>}
      {children}
    </li>
  )
}
