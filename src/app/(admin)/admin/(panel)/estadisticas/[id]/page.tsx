import { notFound } from 'next/navigation'

import { AdminLink } from '@/components/admin/AdminLink'
import { AdminPage } from '@/components/admin/AdminPage'
import { Card } from '@/components/admin/Card'
import { Kpi } from '@/components/admin/Kpi'
import { LineChart } from '@/components/admin/LineChart'
import { ShareBars } from '@/components/admin/ShareBars'
import { env } from '@/config/env'
import { requireStaff } from '@/lib/auth/requireStaff'
import { readPostStats } from '@/utils/db/readerCounts'
import { dayAndMonth } from '@/utils/argentinaTime'
import { dayWeekday, decimal, number, statsPath, when } from '@/utils/stats'
import { idParam } from '@/utils/dbId'

/** Una nota (#112): one post's numbers since it went up, opened from a title on Estadísticas. */
export default async function PostStatsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff({ stats: ['see'] })
  const id = idParam((await params).id)
  const s = id ? await readPostStats(id, new Date()) : null
  if (!s) notFound()

  const change =
    s.firstWeekVisits !== null && s.averageFirstWeek
      ? (s.firstWeekVisits / s.averageFirstWeek - 1) * 100
      : null

  return (
    <AdminPage
      title={s.title}
      crumbs={[{ label: 'Estadísticas', href: statsPath }, { label: s.title }]}
      back={{ label: 'Estadísticas', href: statsPath }}
      description={
        <span className="text-[13px]">
          {[s.categories[0], `publicada el ${when(s.publishedAt)}`].filter(Boolean).join(' · ')} ·
          números desde que se publicó
        </span>
      }
      actions={
        <div className="flex flex-wrap gap-2.5">
          {s.published && (
            <a
              href={`${env.SITE_URL}/nota/${s.slug}`}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost border-line"
            >
              Ver la nota
            </a>
          )}
          <AdminLink href={`/notas/${s.id}`} className="btn-ghost border-line">
            Editar
          </AdminLink>
        </div>
      }
    >
      <Card title={s.olderThan30 ? 'Visitas por día, últimos 30 días' : 'Visitas por día'}>
        <div className="flex flex-wrap items-start gap-x-14 gap-y-[22px] max-lg:gap-x-7">
          <Kpi label="Visitas" value={number(s.visits)} />
          <Kpi
            label="En sus primeros 7 días"
            value={s.firstWeekVisits === null ? '—' : number(s.firstWeekVisits)}
          >
            {s.firstWeekVisits === null ? (
              <span className="text-[12.5px] text-muted">
                {s.old ? 'antes de que contáramos' : 'todavía cuenta'}
              </span>
            ) : (
              change !== null && (
                <span
                  className={`text-[12.5px] tabular-nums ${change >= 0 ? 'text-ok-fg' : 'text-muted'}`}
                >
                  {change >= 0 ? '▲' : '▼'} {decimal(Math.abs(change))} % vs las notas del mes
                  anterior
                </span>
              )
            )}
          </Kpi>
          <Kpi label="Compartidas" value={number(s.shares)}>
            <span className="text-[12.5px] text-muted">
              {decimal(s.sharesPer100)} por cada 100 visitas
            </span>
          </Kpi>
        </div>
        {change !== null && (
          <p className="text-[12.5px] text-muted">
            Las notas del mes anterior: el promedio de las que se publicaron en los 30 días antes
            que esta, en sus primeros 7 días.
          </p>
        )}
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

      <div className="grid gap-5 md:grid-cols-2 md:gap-6">
        <Card title="De dónde llegan sus lectores">
          <ShareBars rows={s.sources} />
        </Card>
        <Card title="Compartidas, por red">
          <ShareBars rows={s.networks} />
          <p className="text-[12.5px] text-muted">
            {number(s.shares)} clics en los botones de compartir de la nota.
          </p>
        </Card>
      </div>
    </AdminPage>
  )
}
