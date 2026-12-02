import Link from 'next/link'
import type { ReactNode } from 'react'

import { timeZone } from '@/lib/blockStatus'
import { weekdayLabel } from '@/lib/stats'

import styles from './Stats.module.css'

export const number = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format
export const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format
const clock = new Intl.DateTimeFormat('es-AR', {
  timeZone,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
}).format
const dayMonthYear = new Intl.DateTimeFormat('es-AR', { timeZone, dateStyle: 'short' }).format
const dayMonth = new Intl.DateTimeFormat('es-AR', { timeZone, day: 'numeric', month: 'numeric' })
  .format

/** "Lun 9/11, 09:15" */
export const when = (iso: string) =>
  `${weekdayLabel(new Date(iso))} ${dayMonth(new Date(iso))}, ${clock(new Date(iso))}`
export const fullDay = (iso: string) => dayMonthYear(new Date(iso))

/** "▲ 12,5 % vs octubre", or nothing without a number to compare with. */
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
    <span className={`${styles.change} ${change >= 0 ? styles.up : ''}`}>
      {change >= 0 ? '▲' : '▼'} {decimal(Math.abs(change))} % vs {vs}
    </span>
  )
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={styles.card}>
      <h3>{title}</h3>
      {children}
    </section>
  )
}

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
    <div className={styles.kpi}>
      <span className={styles.kpiValue}>{value}</span>
      <span className={styles.muted}>{label}</span>
      {children}
    </div>
  )
}

/** Rows with a % and a grey bar; `change` is points up or down against the period before. */
export function Bars({
  rows,
}: {
  rows: { label: string; percent: number; change?: number | null; other?: boolean }[]
}) {
  return (
    <ul className={styles.bars}>
      {rows.map((r) => (
        <li key={r.label}>
          <span className={styles.barRow}>
            <span className={r.other ? styles.muted : ''}>{r.label}</span>
            <b>
              {r.percent} %
              {r.change != null && (
                <small>{r.change > 0 ? `+${r.change}` : r.change === 0 ? '=' : r.change}</small>
              )}
            </b>
          </span>
          <span className={styles.bar}>
            <i style={{ width: `${r.percent}%` }} />
          </span>
        </li>
      ))}
    </ul>
  )
}

export const Note = ({ children }: { children: ReactNode }) => (
  <p className={styles.note}>{children}</p>
)
export const Empty = ({ children }: { children: ReactNode }) => (
  <p className={styles.empty}>{children}</p>
)

/** A post title that opens its own numbers (Una nota), with what goes under it. */
export function PostRow({
  href,
  title,
  meta,
  value,
  unit,
}: {
  href: string
  title: string
  meta: string
  value: string
  unit: string
}) {
  return (
    <li>
      <span className={styles.rowTitle}>
        <Link href={href}>{title}</Link>
        <small>{meta}</small>
      </span>
      <span className={styles.rowValue}>
        <b>{value}</b>
        <small>{unit}</small>
      </span>
    </li>
  )
}
