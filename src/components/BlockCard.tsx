import type { CSSProperties, ReactNode } from 'react'

import Card7 from '@/components/blocks/card-7'
import type { Block } from '@/payload-types'

type Props = { block: Block; className?: string; style?: CSSProperties; children: ReactNode }

/**
 * One block in a location, as a list item: its image (children), linked if it has a link. Ads carry the
 * "Publicidad" label and open their link in a new tab, marked sponsored; promos are plain links.
 */
export function BlockCard({ block, className, style, children }: Props) {
  const ad = block.type === 'ad'
  const body = 'flex min-h-0 flex-1 items-center justify-center'
  return (
    <Card7 caption={ad ? 'Publicidad' : undefined} className={className} style={style}>
      {block.link ? (
        <a
          href={block.link}
          className={body}
          {...(ad && { target: '_blank', rel: 'sponsored noopener' })}
        >
          {children}
          {ad && <span className="sr-only"> (se abre en una pestaña nueva)</span>}
        </a>
      ) : (
        <div className={body}>{children}</div>
      )}
    </Card7>
  )
}
