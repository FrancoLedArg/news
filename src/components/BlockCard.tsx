import type { CSSProperties, ReactNode } from 'react'

import Card7 from '@/components/blocks/card-7'
import type { SiteBlock } from '@/utils/db/blocks'

type Props = { block: Pick<SiteBlock, 'type' | 'link'>; style?: CSSProperties; children: ReactNode }

/**
 * One block in a location, as a list item: its image (children), linked if it has a link. Ads carry the
 * "Publicidad" label and open their link in a new tab, marked sponsored; promos are plain links.
 */
export function BlockCard({ block, style, children }: Props) {
  const ad = block.type === 'ad'
  const body = 'flex min-h-0 flex-1 items-center justify-center'
  return (
    <Card7 caption={ad ? 'Publicidad' : undefined} style={style}>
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
