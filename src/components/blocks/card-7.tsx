import type { CSSProperties, ReactNode } from 'react'

// React Bits Pro card-7 ("Changelog cards"), cut down to its card frame and caption line. The bookmark button,
// author row and sample entries are gone, so it needs no client code.

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

const text3 = 'text-neutral-900/66 dark:text-neutral-100/66'
const typeCaption = 'text-[12px]/[16px] font-normal tabular-nums'
const frame =
  'relative flex min-w-0 flex-col overflow-hidden rounded-[var(--rb-r-lg,10px)] border border-neutral-900/10 dark:border-neutral-100/14 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100'

type Props = {
  /** The small line above the content, such as "Publicidad". */
  caption?: string
  className?: string
  style?: CSSProperties
  children: ReactNode
}

export default function Card7({ caption, className, style, children }: Props) {
  return (
    <li className={cx(frame, 'p-2', className)} style={style}>
      {caption && (
        <p className={cx(typeCaption, text3, 'mb-1.5 uppercase tracking-wide')}>{caption}</p>
      )}
      {children}
    </li>
  )
}
