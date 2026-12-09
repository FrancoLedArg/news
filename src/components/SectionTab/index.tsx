import type { ReactNode } from 'react'

/** An ink tab on a 3px ink line (#89): "Lo último", "Seguí leyendo", widget names, the author. */
export function SectionTab({
  children,
  as: Tab = 'h2',
  className = '',
}: {
  children: ReactNode
  as?: 'h1' | 'h2' | 'h3' | 'p'
  className?: string
}) {
  return (
    <div className={`border-t-3 border-ink ${className}`}>
      <Tab className="label inline-block bg-ink px-2.5 pt-[7px] pb-1.5 text-tab text-paper">
        {children}
      </Tab>
    </div>
  )
}
