import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'

import {
  addDays,
  daysBetween,
  dayWeekday,
  dayAndMonth,
  periodKinds,
  readPostStats,
  readStats,
  statsPath,
  type PeriodKind,
  type Stats,
} from '@/lib/stats'

import { LineChart } from './LineChart'
import {
  Bars,
  Card,
  Change,
  decimal,
  Empty,
  fullDay,
  Kpi,
  Note,
  number,
  PostRow,
  when,
} from './parts'
import { PostStats } from './PostStats'
import styles from './Stats.module.css'

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

/** The statistics page (#112), or one post's numbers with `?nota=ID`. */
export async function StatsView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult
  const { payload, user } = req
  // Payload doesn't protect custom views.
  if (!user)
    redirect(`${payload.config.routes.admin}/login?redirect=${encodeURIComponent(statsPath)}`)
  const page = formatAdminURL({ adminRoute: payload.config.routes.admin, path: statsPath })
  const now = new Date()

  const kindParam = one(searchParams?.periodo)
  const kind: PeriodKind = kindParam && kindParam in periodKinds ? (kindParam as PeriodKind) : 'mes'
  const dayParam = one(searchParams?.dia)
  const on = dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) ? dayParam : undefined
  const postId = Number(one(searchParams?.nota))

  let body
  if (postId > 0) {
    const stats = await readPostStats(payload, postId, now)
    body = stats ? (
      <PostStats
        back={page}
        edit={formatAdminURL({
          adminRoute: payload.config.routes.admin,
          path: `/collections/posts/${postId}`,
        })}
        stats={stats}
      />
    ) : (
      <Empty>Esa nota no existe o nunca se publicó.</Empty>
    )
  } else {
    body = <PeriodPage page={page} stats={await readStats(payload, kind, on, now)} />
  }

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      searchParams={searchParams}
      user={user}
      visibleEntities={visibleEntities}
    >
      <Gutter className={styles.page}>{body}</Gutter>
    </DefaultTemplate>
  )
}

function PeriodPage({ stats: s, page }: { stats: Stats; page: string }) {
  const p = s.period
  const href = (kind: PeriodKind, dia?: string) =>
    `${page}?${new URLSearchParams({ periodo: kind, ...(dia && { dia }) })}`
  const nota = (id: number) => `${page}?nota=${id}`
  const vs = p.vs
  const meta = (x: { categories: string[]; publishedAt: string }) =>
    [x.categories[0], when(x.publishedAt)].filter(Boolean).join(' · ')
  const year = p.kind === 'ano'
  const grew = s.sources.filter((x) => (x.change ?? 0) > 0).sort((a, b) => b.change! - a.change!)[0]
  const best = s.byCategory[0]
  const worst = s.byCategory[s.byCategory.length - 1]
  const noDone = <Empty>Las notas de este período todavía no cumplen 7 días.</Empty>

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1>Estadísticas</h1>
          <p className={styles.muted}>
            {p.prev
              ? `Comparado con ${vs}${p.current ? ' · hoy cuenta hasta ahora' : ''}`
              : 'Sin período anterior para comparar'}
          </p>
        </div>
        <div className={styles.actions}>
          <nav aria-label="Período" className={styles.segment}>
            {(Object.keys(periodKinds) as PeriodKind[]).map((k) => (
              <Link aria-current={k === p.kind ? 'true' : undefined} href={href(k)} key={k}>
                {periodKinds[k]}
              </Link>
            ))}
          </nav>
          <div className={styles.stepper}>
            {p.back ? (
              <Link aria-label="Anterior" href={href(p.kind, p.back)}>
                ‹
              </Link>
            ) : (
              <span aria-disabled="true" aria-label="Anterior">
                ‹
              </span>
            )}
            <b>{p.label}</b>
            {p.next ? (
              <Link aria-label="Siguiente" href={href(p.kind, p.next)}>
                ›
              </Link>
            ) : (
              <span aria-disabled="true" aria-label="Siguiente">
                ›
              </span>
            )}
          </div>
        </div>
      </div>

      <section className={styles.section}>
        <h2>Cómo nos fue</h2>
        <Card title="Visitas">
          <div className={styles.kpis}>
            <Kpi label="Visitas" value={number(s.visits)}>
              <Change before={s.prevVisits} now={s.visits} vs={vs} />
            </Kpi>
            <Kpi label="Compartidas" value={number(s.shares)}>
              <Change before={s.prevShares} now={s.shares} vs={vs} />
            </Kpi>
            <Kpi label="Notas publicadas" value={number(s.published)}>
              <Change before={s.prevPublished} now={s.published} vs={vs} />
            </Kpi>
            <Kpi
              label="Visitas por nota, primeros 7 días"
              value={s.averageFirstWeek === null ? '—' : number(s.averageFirstWeek)}
            >
              <Change before={s.prevAverageFirstWeek} now={s.averageFirstWeek} vs={vs} />
            </Kpi>
          </div>
          <LineChart
            axis={
              year
                ? s.line.map((w) => (+w.day.slice(8) <= 7 ? monthShort(w.day) : ''))
                : Array.from(
                    { length: Math.max(s.line.length, s.ghost.length, slots(p)) },
                    (_, i) =>
                      p.kind === 'semana' ? weekAxis(p.from, i) : i % 3 === 0 ? String(i + 1) : '',
                  )
            }
            ghost={s.ghost.map((g) => ({
              count: g.count,
              tip: `${dayWeekday(g.day)} ${dayAndMonth(g.day)}`,
            }))}
            label={year ? 'Visitas por semana' : 'Visitas por día'}
            points={s.line.map((d) => ({
              count: d.count,
              partial: d.partial,
              tip: d.partial
                ? year
                  ? 'Esta semana, hasta ahora'
                  : 'Hoy, hasta ahora'
                : year
                  ? `Semana del ${dayAndMonth(d.day)}`
                  : `${dayWeekday(d.day)} ${dayAndMonth(d.day)}`,
            }))}
          />
          {s.ghost.length > 0 && (
            <div className={styles.key}>
              <span>
                <i />
                {p.label}
              </span>
              <span>
                <i className={styles.keyGhost} />
                {p.kind === 'mes' ? 'Mes anterior' : 'Semana anterior'}
              </span>
            </div>
          )}
        </Card>
      </section>

      <section className={styles.section}>
        <h2>Qué notas rindieron</h2>
        <div className={styles.pair}>
          <Card title="Rindieron más">
            {s.best.length ? (
              <ol className={styles.rank}>
                {s.best.map((x) => (
                  <PostRow
                    href={nota(x.id)}
                    key={x.id}
                    meta={meta(x)}
                    title={x.title}
                    unit="en 7 días"
                    value={number(x.firstWeekVisits)}
                  />
                ))}
              </ol>
            ) : (
              noDone
            )}
            {s.counting > 0 && (
              <Note>
                {s.counting === 1
                  ? '1 nota de los últimos 7 días todavía cuenta: entra cuando cumple 7 días.'
                  : `${s.counting} notas de los últimos 7 días todavía cuentan: entran cuando cumplen 7 días.`}
              </Note>
            )}
          </Card>
          <Card title="Rindieron menos">
            {s.worst.length ? (
              <ol className={styles.rank}>
                {s.worst.map((x) => (
                  <PostRow
                    href={nota(x.id)}
                    key={x.id}
                    meta={meta(x)}
                    title={x.title}
                    unit="en 7 días"
                    value={number(x.firstWeekVisits)}
                  />
                ))}
              </ol>
            ) : (
              noDone
            )}
          </Card>
        </div>
        <div className={styles.pair}>
          <Card title="Más compartidas">
            {s.mostShared.length ? (
              <ol className={styles.rank}>
                {s.mostShared.map((x) => (
                  <PostRow
                    href={nota(x.id)}
                    key={x.id}
                    meta={meta(x)}
                    title={x.title}
                    unit={`${number(x.firstWeekShares)} de ${number(x.firstWeekVisits)}`}
                    value={`${decimal((100 * x.firstWeekShares) / x.firstWeekVisits)} %`}
                  />
                ))}
              </ol>
            ) : (
              <Empty>
                Ninguna nota de este período pasó las 1.000 visitas en sus primeros 7 días.
              </Empty>
            )}
            <Note>Compartidas por cada 100 visitas. Solo notas con más de 1.000 visitas.</Note>
          </Card>
          <Card title="Siguen leyéndose">
            {s.stillRead.length ? (
              <ol className={styles.rank}>
                {s.stillRead.map((x) => (
                  <PostRow
                    href={nota(x.id)}
                    key={x.id}
                    meta={`Publicada el ${fullDay(x.publishedAt)} · Google ${Math.round((100 * x.google) / x.visits)} %`}
                    title={x.title}
                    unit="en el período"
                    value={number(x.visits)}
                  />
                ))}
              </ol>
            ) : (
              <Empty>Ninguna nota anterior tuvo visitas en este período.</Empty>
            )}
            <Note>
              Notas de antes de este período que la gente sigue buscando. Conviene tenerlas al día.
            </Note>
          </Card>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Qué conviene publicar</h2>
        <Card title="Por categoría">
          {best ? (
            <>
              {s.byCategory.length > 1 && (
                <p className={styles.find}>
                  <b>{best.name}</b> rinde {decimal(best.average / s.averageAll)} veces el promedio
                  por nota; <b>{worst.name}</b>, {decimal(worst.average / s.averageAll)}.
                </p>
              )}
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Categoría</th>
                      <th className={styles.num}>Notas</th>
                      <th className={`${styles.num} ${styles.hidePhone}`}>Visitas, 7 días</th>
                      <th>Por nota</th>
                      <th className={`${styles.num} ${styles.hidePhone}`}>Compartidas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.byCategory.map((c) => (
                      <tr key={c.name}>
                        <td>{c.name}</td>
                        <td className={styles.num}>{c.posts}</td>
                        <td className={`${styles.num} ${styles.hidePhone}`}>{number(c.visits)}</td>
                        <td className={styles.barCell}>
                          <span className={styles.bar}>
                            <i style={{ width: `${(100 * c.average) / (best.average || 1)}%` }} />
                          </span>
                          <b>{number(c.average)}</b>
                        </td>
                        <td className={`${styles.num} ${styles.hidePhone}`}>
                          {decimal(c.sharesPer100)} %
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Note>Una nota con dos categorías cuenta en las dos.</Note>
            </>
          ) : (
            noDone
          )}
        </Card>
        <div className={styles.pair}>
          <Slots average={s.averageAll} by="hour" slots={s.byHour} />
          <Slots average={s.averageAll} by="weekday" slots={s.byWeekday} />
        </div>
      </section>

      <section className={styles.section}>
        <h2>Quién nos lee</h2>
        <div className={styles.tri}>
          <Card title="De dónde llegan">
            {grew && (
              <p className={styles.find}>
                <b>{grew.label}</b> sube {grew.change} punto{grew.change === 1 ? '' : 's'} vs {vs}.
              </p>
            )}
            <Bars rows={s.sources} />
            {p.prev && <Note>El número chico: puntos más o menos que en el período anterior.</Note>}
          </Card>
          <Card title="Desde dónde leen">
            <Bars rows={s.places} />
          </Card>
          <Card title="Compartidas, por red">
            <Bars rows={s.networks} />
            <Note>{number(s.shares)} clics en los botones de compartir de las notas.</Note>
          </Card>
        </div>
      </section>
    </>
  )
}

const weekdayNames: Record<string, string> = {
  Lun: 'lunes',
  Mar: 'martes',
  Mié: 'miércoles',
  Jue: 'jueves',
  Vie: 'viernes',
  Sáb: 'sábado',
  Dom: 'domingo',
}

/** Hora / Día de publicación: average first-7-days visits per slot; fewer than 5 posts is hatched. */
function Slots({
  slots,
  by,
  average,
}: {
  slots: Stats['byHour']
  by: 'hour' | 'weekday'
  average: number
}) {
  const title = by === 'hour' ? 'Hora de publicación' : 'Día de publicación'
  const best = slots.find((x) => x.best)
  if (!best)
    return (
      <Card title={title}>
        <Empty>Pocas notas en este período para ver un patrón. Pruebe con Mes o Año.</Empty>
      </Card>
    )
  const max = Math.max(...slots.map((x) => x.average))
  const more = `${decimal((best.average / average - 1) * 100)} % más que el promedio`
  return (
    <Card title={title}>
      <p className={styles.find}>
        {by === 'hour' ? (
          <>
            Las notas de <b>{best.label} h</b> rinden {more}.
          </>
        ) : (
          <>
            Las notas del <b>{weekdayNames[best.label]}</b> rinden {more}.
          </>
        )}
      </p>
      <div className={styles.columns}>
        {slots.map((x) => (
          <div
            className={`${styles.column} ${x.best ? styles.best : ''} ${x.few ? styles.few : ''}`}
            key={x.label}
            title={`${x.posts} notas`}
          >
            <span
              className={styles.columnBar}
              style={{ height: `${(100 * x.average) / max || 4}%` }}
            >
              {x.best && <span>{number(x.average)}</span>}
            </span>
            <span className={styles.columnLabel}>{x.label}</span>
          </div>
        ))}
      </div>
      <Note>
        Visitas por nota en sus primeros 7 días. Rayado: menos de 5 notas, no alcanza para sacar
        conclusiones.
      </Note>
    </Card>
  )
}

const months = 'Ene Feb Mar Abr May Jun Jul Ago Sep Oct Nov Dic'.split(' ')
const monthShort = (d: string) => months[+d.slice(5, 7) - 1]
const slots = (p: Stats['period']) => daysBetween(p.from, p.end) + 1
const weekAxis = (from: string, i: number) =>
  `${dayWeekday(addDays(from, i))} ${+addDays(from, i).slice(8)}`
