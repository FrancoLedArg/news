import { Button } from '@payloadcms/ui'
import Link from 'next/link'

import { dayWeekday, dayAndMonth, type PostStats as Stats } from '@/lib/stats'

import { LineChart } from './LineChart'
import { Bars, Card, decimal, Kpi, Note, number, when } from './parts'
import styles from './Stats.module.css'

/** Una nota: one post's numbers since it went up, opened from a title on the statistics page. */
export function PostStats({ stats: s, back, edit }: { stats: Stats; back: string; edit: string }) {
  const change =
    s.firstWeekVisits !== null && s.averageFirstWeek
      ? (s.firstWeekVisits / s.averageFirstWeek - 1) * 100
      : null
  return (
    <>
      <div>
        <Link className={styles.back} href={back}>
          ← Estadísticas
        </Link>
        <div className={styles.head}>
          <div>
            <h1 className={styles.postTitle}>{s.title}</h1>
            <p className={styles.muted}>
              {[s.categories[0], `publicada el ${when(s.publishedAt)}`].filter(Boolean).join(' · ')}{' '}
              · números desde que se publicó
            </p>
          </div>
          <div className={styles.actions}>
            {s.live && (
              <Button
                buttonStyle="secondary"
                el="anchor"
                margin={false}
                newTab
                url={`/nota/${s.slug}`}
              >
                Ver la nota
              </Button>
            )}
            <Button buttonStyle="secondary" el="link" margin={false} url={edit}>
              Editar
            </Button>
          </div>
        </div>
      </div>

      <Card title={s.olderThan30 ? 'Visitas por día, últimos 30 días' : 'Visitas por día'}>
        <div className={styles.kpis}>
          <Kpi label="Visitas" value={number(s.visits)} />
          <Kpi
            label="En sus primeros 7 días"
            value={s.firstWeekVisits === null ? '—' : number(s.firstWeekVisits)}
          >
            {s.firstWeekVisits === null ? (
              <span className={styles.change}>todavía cuenta</span>
            ) : (
              change !== null && (
                <span className={`${styles.change} ${change >= 0 ? styles.up : ''}`}>
                  {change >= 0 ? '▲' : '▼'} {decimal(Math.abs(change))} % vs el promedio
                </span>
              )
            )}
          </Kpi>
          <Kpi label="Compartidas" value={number(s.shares)}>
            <span className={styles.change}>{decimal(s.sharesPer100)} por cada 100 visitas</span>
          </Kpi>
        </div>
        <LineChart
          axis={s.line.map((d, i) =>
            d.partial ? 'Hoy' : s.line.length <= 10 || i % 3 === 0 ? dayAndMonth(d.day) : '',
          )}
          height={220}
          label="Visitas por día"
          points={s.line.map((d) => ({
            count: d.count,
            partial: d.partial,
            tip: d.partial ? 'Hoy, hasta ahora' : `${dayWeekday(d.day)} ${dayAndMonth(d.day)}`,
          }))}
        />
      </Card>

      <div className={styles.pair}>
        <Card title="De dónde llegan sus lectores">
          <Bars rows={s.sources} />
        </Card>
        <Card title="Compartidas, por red">
          <Bars rows={s.networks} />
          <Note>{number(s.shares)} clics en los botones de compartir de la nota.</Note>
        </Card>
      </div>
    </>
  )
}
