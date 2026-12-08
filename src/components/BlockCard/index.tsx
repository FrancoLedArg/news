import type { ReactNode } from 'react'

import type { SiteBlock } from '@/utils/db/blocks'

type Props = { block: Pick<SiteBlock, 'type' | 'link'>; children: ReactNode }

/**
 * An ad or promo's frame (#93), in the side column and the banner: ink border, hard shadow, and on ads the
 * "Publicidad" tab. Its image (children) is linked if the block has a link: ads open in a new tab, marked
 * sponsored; promos are plain links. Fills the height its parent gives it.
 */
export function BlockCard({ block, children }: Props) {
  const ad = block.type === 'ad'
  const body = 'flex h-full items-center justify-center'
  return (
    <div className="relative h-full border-2 border-ink bg-paper shadow-[6px_6px_0_var(--color-ink)]">
      {ad && (
        <span className="label absolute top-0 left-0 z-10 bg-ink px-[7px] py-[5px] text-ad-tag text-paper">
          Publicidad
        </span>
      )}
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
    </div>
  )
}
