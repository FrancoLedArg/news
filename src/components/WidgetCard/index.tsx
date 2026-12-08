import type { ReactNode } from 'react'

import { SectionTab } from '@/components/SectionTab'

/**
 * The card every widget uses (#93): grey, a 3px ink line on top, an ink tab in the corner. It fills the height its
 * parent gives it (a side column slot) and cuts what overflows; with no height set (the phone menu) it fits its
 * content.
 */
export function WidgetCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className="flex h-full min-h-0 flex-col overflow-hidden bg-paper-2 px-[18px] pb-4"
    >
      <SectionTab className="-mx-[18px] mb-3.5">{title}</SectionTab>
      {children}
    </section>
  )
}

/** The credit line at the bottom of a widget, which the sources' terms ask for. */
export function WidgetSource({ children }: { children: ReactNode }) {
  return <p className="mt-auto pt-3.5 text-source text-muted">{children}</p>
}
