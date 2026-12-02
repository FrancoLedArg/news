import Link from 'next/link'

import type { readersToday } from '@/lib/readersToday'

import { Icon } from './icons'
import styles from './StartScreen.module.css'

type Readers = Awaited<ReturnType<typeof readersToday>>

const number = new Intl.NumberFormat('es-AR').format
const weekdays = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const weekday = (day: string) => weekdays[new Date(`${day}T00:00:00Z`).getUTCDay()]

/**
 * Visits per day as a line, as in the #104 prototype: full days solid over a soft area, today an open dot on a
 * dashed segment because it is still counting. Hovering, focusing or tapping a day shows a guide and its visits.
 */
function DaysChart({ days }: { days: Readers['days'] }) {
  const [W, H, T, B] = [640, 190, 10, 34]
  const step = W / days.length
  const top = Math.max(1, ...days.map((d) => d.count)) * 1.1
  const x = (i: number) => step * i + step / 2
  const y = (v: number) => T + (1 - v / top) * (H - T - B)
  const n = days.length - 1
  const full = days.slice(0, n)
  const line = full.map((d, i) => `${i ? 'L' : 'M'}${x(i)} ${y(d.count)}`).join(' ')
  const [tw, th] = [120, 40]

  return (
    <svg
      aria-label="Visitas por día, últimas dos semanas"
      className={styles.chart}
      role="img"
      viewBox={`0 0 ${W} ${H}`}
    >
      <line className={styles.grid} x1={0} x2={W} y1={y(0)} y2={y(0)} />
      <path className={styles.area} d={`${line} L${x(n - 1)} ${y(0)} L${x(0)} ${y(0)} Z`} />
      <path className={styles.series} d={line} />
      {full.map((d, i) => (
        <circle className={styles.point} cx={x(i)} cy={y(d.count)} key={d.day} r={2.5} />
      ))}
      <line
        className={styles.todayLine}
        x1={x(n - 1)}
        x2={x(n)}
        y1={y(full[n - 1].count)}
        y2={y(days[n].count)}
      />
      <circle className={styles.todayDot} cx={x(n)} cy={y(days[n].count)} r={4} />
      {days.map((d, i) => (
        <text className={i === n ? styles.now : undefined} key={d.day} textAnchor="middle" x={x(i)}>
          <tspan x={x(i)} y={H - 18}>
            {i === n ? 'Hoy' : weekday(d.day)[0]}
          </tspan>
          <tspan x={x(i)} y={H - 4}>
            {+d.day.slice(8)}
          </tspan>
        </text>
      ))}
      {days.map((d, i) => {
        const [cx, cy] = [x(i), y(d.count)]
        const tx = Math.min(Math.max(cx - tw / 2, 0), W - tw)
        const ty = cy - th - 12 < 0 ? cy + 12 : cy - th - 12 // below the point when there's no room above
        const when =
          i === n
            ? 'Hoy, hasta ahora'
            : `${weekday(d.day)} ${+d.day.slice(8)}/${+d.day.slice(5, 7)}`
        return (
          <g
            aria-label={`${when}: ${number(d.count)} visitas`}
            className={styles.hover}
            key={d.day}
            role="img"
            tabIndex={0}
          >
            <rect fill="transparent" height={H - T - B} width={step} x={cx - step / 2} y={T} />
            <line className={styles.guide} x1={cx} x2={cx} y1={T} y2={H - B} />
            <circle className={styles.ring} cx={cx} cy={cy} r={5} />
            <g
              className={styles.tip}
              // On a phone the label grows from the point's side, so it stays near the point (CSS scale).
              style={{ transformOrigin: `${((cx - tx) / tw) * 100}% ${ty > cy ? '0%' : '100%'}` }}
            >
              <rect height={th} rx={6} width={tw} x={tx} y={ty} />
              <text x={tx + 10} y={ty + 16}>
                {when}
              </text>
              <text className={styles.tipValue} x={tx + 10} y={ty + 32}>
                {number(d.count)} visitas
              </text>
            </g>
          </g>
        )
      })}
    </svg>
  )
}

function Shares(props: {
  icon: 'share' | 'map'
  title: string
  rows: { label: string; percent: number; other?: boolean }[]
}) {
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h2>
          <Icon name={props.icon} size={16} />
          {props.title}
        </h2>
      </div>
      <ul className={styles.bars}>
        {props.rows.map((r) => (
          <li key={r.label}>
            <span className={styles.barRow}>
              <span className={r.other || r.label === 'Otros' ? styles.muted : undefined}>
                {r.label}
              </span>
              <b>{r.percent} %</b>
            </span>
            <span className={styles.bar}>
              <i style={{ width: `${r.percent}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The start screen's left column (#104): today's readers, the last 14 days, and where readers come from. */
export function StartReaders({ readers, statsUrl }: { readers: Readers; statsUrl: string }) {
  return (
    <div className={styles.readers}>
      <section className={styles.card}>
        <div className={styles.cardHead}>
          <h2>
            <Icon name="chart" size={16} />
            Hoy
          </h2>
          <Link className={styles.more} href={statsUrl} prefetch={false}>
            Estadísticas <Icon name="arrow" size={14} />
          </Link>
        </div>
        <div className={styles.kpis}>
          <div className={styles.kpi}>
            <b>{number(readers.visits)}</b>
            <span>
              <Icon name="eye" size={14} />
              Visitas hoy
            </span>
          </div>
          <div className={styles.kpi}>
            <b>{number(readers.shares)}</b>
            <span>
              <Icon name="share" size={14} />
              Compartidas hoy
            </span>
          </div>
        </div>
        <DaysChart days={readers.days} />
      </section>
      <div className={styles.pair}>
        <Shares icon="share" rows={readers.sources} title="De dónde llegan" />
        <Shares icon="map" rows={readers.places} title="Desde dónde leen" />
      </div>
    </div>
  )
}
