import type { ReactNode } from 'react'

import { decimal } from '@/utils/stats'

/** A big number with its label and, under it, how it compares (#112). */
export function Kpi({
  value,
  label,
  children,
}: {
  value: string
  label: string
  children?: ReactNode
}) {
  return (
    <div className="grid gap-1.5 text-[13px]">
      <span className="text-[32px] leading-none font-semibold tracking-[-0.02em] tabular-nums max-lg:text-[25px]">
        {value}
      </span>
      <span className="text-muted">{label}</span>
      {children}
    </div>
  )
}

/** "▲ 12,5 % vs octubre", green when up; nothing without a number to compare with. */
export function Change({
  now,
  before,
  vs,
}: {
  now: number | null
  before: number | null
  vs: string
}) {
  if (now === null || !before) return null
  const change = (now / before - 1) * 100
  return (
    <span
      className={`text-[12.5px] tabular-nums lg:whitespace-nowrap ${change >= 0 ? 'text-ok-fg' : 'text-muted'}`}
    >
      {change >= 0 ? '▲' : '▼'} {decimal(Math.abs(change))} % vs {vs}
    </span>
  )
}
