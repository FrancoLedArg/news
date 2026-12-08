import type { ReactNode } from 'react'

import { AdminLink } from '@/components/admin/AdminLink'
import { AdminPage } from '@/components/admin/AdminPage'
import { Card } from '@/components/admin/Card'
import { Change, Kpi } from '@/components/admin/Kpi'
import { LineChart } from '@/components/admin/LineChart'
import { ShareBars } from '@/components/admin/ShareBars'
import { requireStaff } from '@/lib/auth/requireStaff'
import { addDays, dayAndMonth, daysBetween } from '@/utils/argentinaTime'
import { readStats, type Stats } from '@/utils/db/readerCounts'
import {
  dayWeekday,
  decimal,
  fullDay,
  number,
  periodKinds,
  periodName,
  statsPath,
  when,
  type PeriodKind,
} from '@/utils/stats'
import * as z from 'zod'

// The address is typed by anyone: a wrong value falls back to the opening period.
const filters = z.object({
  periodo: z.enum(['semana', 'mes', 'ano']).catch('mes'),
  dia: z.iso.date().optional().catch(undefined),
})

/** Estadísticas (#112, look A "Por preguntas"): one period, `?periodo=semana|mes|ano&dia=YYYY-MM-DD`. */
export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await requireStaff({ stats: ['see'] })
  const { periodo: kind, dia: on } = filters.parse(await searchParams)
  const s = await readStats(kind, on, new Date())
  const p = s.period

  const href = (k: PeriodKind, dia?: string | null) =>
    `${statsPath}?${new URLSearchParams({ periodo: k, ...(dia && { dia }) })}`
  const nota = (id: number) => `${statsPath}/${id}`
  const vs = p.vs
  const name = periodName(p)
  const meta = (x: { categories: string[]; publishedAt: Date }) =>
    [x.categories[0], when(x.publishedAt)].filter(Boolean).join(' · ')
  const year = p.kind === 'ano'
  const grew = s.sources.filter((x) => (x.change ?? 0) > 0).sort((a, b) => b.change! - a.change!)[0]
  const best = s.byCategory[0]
  const worst = s.byCategory[s.byCategory.length - 1]
  const noDone = <Empty>Las notas de este período todavía no cumplen 7 días.</Empty>
  const stepLink =
    'grid h-9 w-[38px] place-items-center text-[18px] text-fg aria-disabled:text-line'

  return (
    <AdminPage
      title="Estadísticas"
      crumbs={[{ label: 'Estadísticas' }]}
      description={
        <span className="text-[13px]">
          {p.prev
            ? `Comparado con ${vs}${p.current ? ' · hoy cuenta hasta ahora' : ''}`
            : 'Sin período anterior para comparar'}
        </span>
      }
      actions={
        <div className="flex flex-wrap items-center gap-2.5 max-lg:w-full">
          <nav
            aria-label="Período"
            className="inline-flex overflow-hidden rounded-ui border border-line"
          >
            {(Object.keys(periodKinds) as PeriodKind[]).map((k) => (
              <AdminLink
                key={k}
                href={href(k)}
                aria-current={k === p.kind ? 'true' : undefined}
                className="border-line px-3.5 py-2 text-[13.5px] not-first:border-l aria-[current]:bg-primary aria-[current]:font-semibold aria-[current]:text-primary-fg"
              >
                {periodKinds[k]}
              </AdminLink>
            ))}
          </nav>
          <div className="inline-flex items-center rounded-ui border border-line max-lg:w-full">
            {p.back ? (
              <AdminLink aria-label="Anterior" href={href(p.kind, p.back)} className={stepLink}>
                ‹
              </AdminLink>
            ) : (
              <span aria-disabled="true" aria-label="Anterior" className={stepLink}>
                ‹
              </span>
            )}
            <b className="min-w-[150px] text-center font-semibold max-lg:min-w-0 max-lg:flex-1">
              {p.label}
            </b>
            {p.next ? (
              <AdminLink aria-label="Siguiente" href={href(p.kind, p.next)} className={stepLink}>
                ›
              </AdminLink>
            ) : (
              <span aria-disabled="true" aria-label="Siguiente" className={stepLink}>
                ›
              </span>
            )}
          </div>
        </div>
      }
    >
      <Section title="Cómo nos fue">
        <Card title="Visitas">
          <div className="flex flex-wrap items-start gap-x-14 gap-y-[22px] max-lg:gap-x-7">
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
            <div className="flex flex-wrap gap-[18px] text-[12px] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <i className="inline-block h-0.5 w-4 bg-fg" />
                {p.label}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="inline-block h-0.5 w-4 bg-ghost" />
                {p.kind === 'mes' ? 'Mes anterior' : 'Semana anterior'}
              </span>
            </div>
          )}
        </Card>
      </Section>

      <Section title="Qué notas rindieron">
        <div className="grid gap-5 md:grid-cols-2 md:gap-6">
          <Card title="Rindieron más">
            {s.best.length ? (
              <Ranking>
                {s.best.map((x) => (
                  <PostRow
                    key={x.id}
                    href={nota(x.id)}
                    meta={meta(x)}
                    title={x.title}
                    unit="en 7 días"
                    value={number(x.firstWeekVisits)}
                  />
                ))}
              </Ranking>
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
              <Ranking>
                {s.worst.map((x) => (
                  <PostRow
                    key={x.id}
                    href={nota(x.id)}
                    meta={meta(x)}
                    title={x.title}
                    unit="en 7 días"
                    value={number(x.firstWeekVisits)}
                  />
                ))}
              </Ranking>
            ) : (
              noDone
            )}
          </Card>
          <Card title="Más compartidas">
            {s.mostShared.length ? (
              <Ranking>
                {s.mostShared.map((x) => (
                  <PostRow
                    key={x.id}
                    href={nota(x.id)}
                    meta={meta(x)}
                    title={x.title}
                    unit={`${number(x.firstWeekShares)} de ${number(x.firstWeekVisits)}`}
                    value={`${decimal((100 * x.firstWeekShares) / x.firstWeekVisits)} %`}
                  />
                ))}
              </Ranking>
            ) : (
              <Empty>
                Ninguna nota de este período pasó las 1.000 visitas en sus primeros 7 días.
              </Empty>
            )}
            <Note>Compartidas por cada 100 visitas. Solo notas con más de 1.000 visitas.</Note>
          </Card>
          <Card title="Siguen leyéndose">
            {s.stillRead.length ? (
              <Ranking>
                {s.stillRead.map((x) => (
                  <PostRow
                    key={x.id}
                    href={nota(x.id)}
                    meta={`Publicada el ${fullDay(x.publishedAt)} · Google ${Math.round((100 * x.google) / x.visits)} %`}
                    title={x.title}
                    unit="en el período"
                    value={number(x.visits)}
                  />
                ))}
              </Ranking>
            ) : (
              <Empty>Ninguna nota anterior tuvo visitas en este período.</Empty>
            )}
            <Note>
              Notas de antes de este período que la gente sigue buscando. Conviene tenerlas al día.
            </Note>
          </Card>
        </div>
      </Section>

      <Section title="Qué conviene publicar">
        <Card title="Por categoría">
          {best ? (
            <>
              {s.byCategory.length > 1 && s.averageAll > 0 && (
                <Find>
                  <b>{best.name}</b> rinde {decimal(best.average / s.averageAll)} veces el promedio
                  por nota de {name}; <b>{worst.name}</b>, {decimal(worst.average / s.averageAll)}.
                </Find>
              )}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[13.5px] [&_td]:border-b [&_td]:border-line [&_td]:p-2.5 [&_th]:border-b [&_th]:border-line [&_th]:px-2.5 [&_th]:pb-2.5 [&_th]:text-left [&_th]:text-[12.5px] [&_th]:font-semibold [&_th]:whitespace-nowrap [&_th]:text-muted">
                  <thead>
                    <tr>
                      <th>Categoría</th>
                      <th className="text-right!">Notas</th>
                      <th className="text-right! max-md:hidden">Visitas, 7 días</th>
                      <th>Por nota</th>
                      <th className="text-right! max-md:hidden">Compartidas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.byCategory.map((c) => (
                      <tr key={c.name}>
                        <td>{c.name}</td>
                        <td className="text-right tabular-nums">{c.posts}</td>
                        <td className="text-right tabular-nums max-md:hidden">
                          {number(c.visits)}
                        </td>
                        <td>
                          <span className="flex min-w-[160px] items-center gap-2.5 max-md:min-w-[110px]">
                            <span className="block h-2 flex-1 overflow-hidden rounded-[3px] bg-grid">
                              <i
                                className="block h-full rounded-[3px] bg-fg opacity-80"
                                style={{ width: `${(100 * c.average) / (best.average || 1)}%` }}
                              />
                            </span>
                            <b className="font-semibold tabular-nums">{number(c.average)}</b>
                          </span>
                        </td>
                        <td className="text-right tabular-nums max-md:hidden">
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
        <div className="grid gap-5 md:grid-cols-2 md:gap-6">
          <Slots average={s.averageAll} by="hour" name={name} slots={s.byHour} />
          <Slots average={s.averageAll} by="weekday" name={name} slots={s.byWeekday} />
        </div>
      </Section>

      <Section title="Quién nos lee">
        <div className="grid gap-5 lg:grid-cols-3">
          <Card title="De dónde llegan">
            {grew && (
              <Find>
                <b>{grew.label}</b> sube {grew.change} punto{grew.change === 1 ? '' : 's'} vs {vs}.
              </Find>
            )}
            <ShareBars rows={s.sources} />
            {p.prev && <Note>El número chico: puntos más o menos que en {vs}.</Note>}
          </Card>
          <Card title="Desde dónde leen">
            <ShareBars rows={s.places} />
          </Card>
          <Card title="Compartidas, por red">
            <ShareBars rows={s.networks} />
            <Note>{number(s.shares)} clics en los botones de compartir de las notas.</Note>
          </Card>
        </div>
      </Section>
    </AdminPage>
  )
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-4">
    <h2 className="mt-2 text-[19px] font-semibold">{title}</h2>
    {children}
  </section>
)
const Note = ({ children }: { children: ReactNode }) => (
  <p className="text-[12.5px] text-muted">{children}</p>
)
const Find = ({ children }: { children: ReactNode }) => (
  <p className="-mt-2.5 text-[13px] text-muted [&_b]:font-semibold [&_b]:text-fg">{children}</p>
)
const Empty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-ui border border-dashed border-line p-3.5 text-center text-[13.5px] text-muted">
    {children}
  </p>
)
const Ranking = ({ children }: { children: ReactNode }) => (
  <ol className="[counter-reset:r]">{children}</ol>
)

/** A post title that opens its own numbers (Una nota), with what goes under it. */
function PostRow(props: {
  href: string
  title: string
  meta: string
  value: string
  unit: string
}) {
  return (
    <li className="grid grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-3 border-t border-line py-[11px] [counter-increment:r] before:text-[13px] before:text-muted before:tabular-nums before:content-[counter(r)] first:border-t-0 first:pt-0">
      <span className="grid min-w-0 gap-[3px]">
        <AdminLink href={props.href} className="truncate font-medium hover:underline">
          {props.title}
        </AdminLink>
        <small className="truncate text-[12px] text-muted">{props.meta}</small>
      </span>
      <span className="grid gap-0.5 text-right">
        <b className="font-semibold tabular-nums">{props.value}</b>
        <small className="truncate text-[12px] text-muted">{props.unit}</small>
      </span>
    </li>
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
  name,
}: {
  slots: Stats['byHour']
  by: 'hour' | 'weekday'
  average: number
  name: string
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
  // The best slot is picked among full slots only, so it can sit at or under an average that counts every post.
  const more =
    average > 0 && best.average > average
      ? `${decimal((best.average / average - 1) * 100)} % más que el promedio de ${name}`
      : `igual o menos que el promedio de ${name}`
  return (
    <Card title={title}>
      <Find>
        {by === 'hour' ? (
          <>
            Las notas de <b>{best.label} h</b> rinden {more}.
          </>
        ) : (
          <>
            Las notas del <b>{weekdayNames[best.label]}</b> rinden {more}.
          </>
        )}
      </Find>
      <div className="flex h-[150px] items-end gap-1.5 pt-[18px]">
        {slots.map((x) => (
          <div
            key={x.label}
            title={`${x.posts} notas`}
            className="grid h-full min-w-0 flex-1 grid-rows-[1fr_auto] gap-1.5"
          >
            <span
              className={`relative self-end rounded-t-[4px] ${
                x.few
                  ? 'border border-b-0 border-dashed border-ghost bg-[repeating-linear-gradient(135deg,var(--line)_0_4px,transparent_4px_8px)]'
                  : x.best
                    ? 'bg-fg/90'
                    : 'bg-fg/28'
              }`}
              style={{ height: `${(100 * x.average) / max || 4}%` }}
            >
              {x.best && (
                <span className="absolute bottom-full left-1/2 -translate-x-1/2 pb-[3px] text-[11px] font-semibold whitespace-nowrap tabular-nums">
                  {number(x.average)}
                </span>
              )}
            </span>
            <span className="text-center text-[11px] whitespace-nowrap text-muted max-md:text-[10px]">
              {x.label}
            </span>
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
