import { HugeiconsIcon } from '@hugeicons/react'
import { Alert02Icon } from '@hugeicons/core-free-icons'
import type { Metadata } from 'next'

import { requireStaff } from '@/lib/auth/requireStaff'
import { readSocialLinks } from '@/utils/db/socialLinks'
import { widgetHealth } from '@/utils/db/widgetChecks'
import { pesos } from '@/utils/readings'

import { RedesForm } from './RedesForm'

export const metadata: Metadata = { title: 'Datos del sitio' }

type Health = { down: boolean; time: string | null }

const degrees = (t: number | null) => (t === null ? '—' : `${Math.round(t)} °C`)

/** One source's box: "Caído desde HH:MM" while its last good reading is over 1 hour old, then that reading. */
function Source({
  name,
  health,
  values,
}: {
  name: string
  health: Health
  values: [string, string][] | null
}) {
  const id = `source-${name.split(' ')[0]}`
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <h3 id={id} className="text-[13px] font-semibold">
        {name}
      </h3>
      {health.down && (
        <p className="flex items-center gap-2 rounded-ui bg-hot px-3 py-2 text-[13px] font-semibold text-hot-fg">
          <HugeiconsIcon icon={Alert02Icon} size={16} strokeWidth={1.8} aria-hidden="true" />
          {health.time ? `Caído desde ${health.time}` : 'Caído: todavía no hay lecturas'}
        </p>
      )}
      {values && (
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-x-[18px] gap-y-3">
          {[...values, ['Leído', health.time!] as [string, string]].map(([label, value]) => (
            <div key={label} className="grid gap-[3px]">
              <dt className="text-[12px] text-muted">{label}</dt>
              <dd className="text-[16px] font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

/** Datos del sitio (#113, #182): Redes, which staff edit, and the weather and dollar readings, which they only see. */
export default async function SiteDataPage() {
  await requireStaff({ siteData: ['manage'] })
  const [rows, { weather, dollar }] = await Promise.all([readSocialLinks(), widgetHealth()])
  const links = { youtube: '', instagram: '', facebook: '' }
  for (const { network, url } of rows) links[network] = url
  const w = weather.reading?.data
  const d = dollar.reading?.data

  return (
    <RedesForm links={links}>
      <h2 className="text-[17px] font-semibold">Clima y dólar</h2>
      <p className="text-[12.5px] text-muted">
        Solo lectura. Los datos llegan solos cada 30 minutos.
      </p>
      <Source
        name="Clima (SMN)"
        health={weather}
        values={
          w
            ? [
                ['Temperatura', degrees(w.temperature)],
                ['Máxima de hoy', degrees(w.high)],
                ['Mínima de hoy', degrees(w.low)],
                ['Cielo', w.sky],
              ]
            : null
        }
      />
      <Source
        name="Dólar (DolarApi)"
        health={dollar}
        values={
          d
            ? [
                ['Oficial compra', pesos(d.oficial.buy)],
                ['Oficial venta', pesos(d.oficial.sell)],
                ['Blue compra', pesos(d.blue.buy)],
                ['Blue venta', pesos(d.blue.sell)],
              ]
            : null
        }
      />
    </RedesForm>
  )
}
