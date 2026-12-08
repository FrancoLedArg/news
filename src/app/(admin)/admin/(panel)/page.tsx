import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import {
  Add01Icon,
  Alert02Icon,
  ChartLineData01Icon,
  Dollar01Icon,
  EyeIcon,
  File01Icon,
  LinkSquare02Icon,
  Location01Icon,
  MapsIcon,
  Share08Icon,
  Sun03Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons'

import { AdminLink } from '@/components/admin/AdminLink'
import { AdminPage } from '@/components/admin/AdminPage'
import { Card, MoreLink } from '@/components/admin/Card'
import { ShareBars } from '@/components/admin/ShareBars'
import { env } from '@/config/env'
import { can } from '@/lib/auth/permissions'
import { requireStaff } from '@/lib/auth/requireStaff'
import { adCounts, adGroups, timeZone } from '@/utils/blockStatus'
import { blockRuns } from '@/utils/db/blocks'
import { openPostsCount } from '@/utils/db/posts'
import { readersToday } from '@/utils/db/readerCounts'
import { lastGoodReadings } from '@/utils/db/widgetChecks'
import { serviceStatus } from '@/utils/readings'
import { number, statsPath } from '@/utils/stats'

import { DaysChart } from './DaysChart'

const longDate = new Intl.DateTimeFormat('es-AR', {
  timeZone,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
}).format

// The square per state, as on the ads map (#111): quiet for what is fine, amber for what ends soon.
const rowTone = {
  onSite: 'border-ok-line bg-ok',
  endingSoon: 'border-warn-line bg-warn',
  startingSoon: 'border-dashed border-ghost',
  inactive: 'border-line bg-chip',
} as const

const icon = (i: IconSvgElement, size = 16) => (
  <HugeiconsIcon icon={i} size={size} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
)

/** The start screen (#104): readers on the left, what needs a look on the right. */
export default async function StartPage() {
  const { user } = await requireStaff()
  const now = new Date()
  const ads = can(user.role, { block: ['manage'] })
  const [blocks, drafts, readings, readers] = await Promise.all([
    ads ? blockRuns() : [],
    openPostsCount(),
    lastGoodReadings(),
    readersToday(now),
  ])
  const counts = adCounts(blocks, now)
  const today = longDate(now).replace(',', '')

  return (
    <AdminPage
      title={`Hola, ${user.name.split(' ')[0]}`}
      description={<span className="text-[14px]">{today[0].toUpperCase() + today.slice(1)}</span>}
      actions={
        <div className="flex gap-2 max-lg:w-full">
          <AdminLink href="/notas/nueva" className="btn max-lg:flex-1">
            {icon(Add01Icon)}
            Nueva nota
          </AdminLink>
          <a
            href={env.SITE_URL}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost border-line max-lg:flex-1"
          >
            {icon(LinkSquare02Icon)}
            Ver el sitio
          </a>
        </div>
      }
    >
      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_310px] lg:gap-6 min-[1440px]:grid-cols-[minmax(0,1fr)_340px] min-[1440px]:gap-7">
        <div className="grid min-w-0 content-start gap-5 lg:gap-7">
          <Card
            title="Hoy"
            icon={ChartLineData01Icon}
            heading="h2"
            size="main"
            more={{ href: statsPath, label: 'Estadísticas' }}
          >
            <div className="flex flex-wrap items-end gap-8 lg:gap-16">
              <Big value={readers.visits} label="Visitas hoy" icon={EyeIcon} />
              <Big value={readers.shares} label="Compartidas hoy" icon={Share08Icon} />
            </div>
            <DaysChart days={readers.days} />
          </Card>
          <div className="grid gap-5 md:grid-cols-2 lg:gap-7">
            <Card title="De dónde llegan" icon={Share08Icon} heading="h2" size="main">
              <ShareBars rows={readers.sources} />
            </Card>
            <Card title="Desde dónde leen" icon={Location01Icon} heading="h2" size="main">
              <ShareBars rows={readers.places} />
            </Card>
          </div>
        </div>

        <div className="flex flex-col gap-5 lg:gap-7">
          {ads && (
            <Card
              title="Publicidad"
              icon={MapsIcon}
              heading="h2"
              size="side"
              alert={counts.endsToday > 0}
              more={{ href: '/publicidad', label: 'Revisar' }}
            >
              <ul className="grid gap-2.5">
                {(Object.keys(rowTone) as (keyof typeof rowTone)[]).map((state) => (
                  <li
                    key={state}
                    className={`flex items-center gap-2.5 text-[13.5px] ${state === 'onSite' ? 'text-muted' : ''}`}
                  >
                    <i className={`inline-block size-2.5 rounded-[3px] border ${rowTone[state]}`} />
                    <span className="flex-1">{adGroups[state]}</span>
                    <b className="font-semibold tabular-nums">{counts[state]}</b>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {/* flex: 1 with a zero basis: Borradores, Clima and Dólar come out the same height (#104). */}
          <Card
            title="Borradores"
            icon={File01Icon}
            heading="h2"
            size="side"
            className="flex-[1_1_0] content-between!"
          >
            <div className="flex items-center justify-between">
              <b className="text-[32px] leading-none font-semibold tracking-[-0.02em] tabular-nums">
                {number(drafts)}
              </b>
              <MoreLink href="/notas" label="Ver" />
            </div>
          </Card>
          <Service
            icon={Sun03Icon}
            name="Clima"
            source="SMN"
            readAt={readings.weather?.checkedAt}
            now={now}
          />
          <Service
            icon={Dollar01Icon}
            name="Dólar"
            source="DolarApi"
            readAt={readings.dollar?.checkedAt}
            now={now}
          />
        </div>
      </div>
    </AdminPage>
  )
}

function Big({ value, label, icon: i }: { value: number; label: string; icon: IconSvgElement }) {
  return (
    <div className="grid gap-1.5">
      <b className="text-[28px] leading-none font-semibold tracking-[-0.02em] tabular-nums lg:text-[36px]">
        {number(value)}
      </b>
      <span className="inline-flex items-center gap-1.5 text-[13px] text-muted">
        {icon(i, 14)}
        {label}
      </span>
    </div>
  )
}

/** Clima or Dólar: only whether the service works (#104). Caído = no good reading for over 1 hour. */
function Service(props: {
  icon: IconSvgElement
  name: string
  source: string
  readAt?: Date
  now: Date
}) {
  const { down, time } = serviceStatus(props.readAt, props.now)
  return (
    <section
      aria-label={props.name}
      className={`grid flex-[1_1_0] content-between gap-4 rounded-[12px] border bg-canvas px-5 pt-[18px] pb-5 max-lg:px-4 ${down ? 'border-hot-line' : 'border-line'}`}
    >
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-chip">
          {icon(props.icon, 20)}
        </span>
        <span className="grid min-w-0 flex-1 gap-px">
          <h2 className="text-[14px] font-semibold">{props.name}</h2>
          <small className="text-[12px] text-muted">{props.source}</small>
        </span>
      </div>
      <div
        className={`flex items-center gap-2.5 rounded-[10px] px-4 py-3.5 ${down ? 'bg-hot text-hot-fg' : 'bg-ok text-ok-fg'}`}
      >
        {icon(down ? Alert02Icon : Tick02Icon, 20)}
        <b className="flex-1 text-[17px] font-semibold">{down ? 'Caído' : 'Funciona'}</b>
        {time && (
          <span className="text-[12.5px] tabular-nums opacity-85">
            {down ? `desde ${time}` : time}
          </span>
        )}
      </div>
    </section>
  )
}
