import { smnSite } from '@/lib/readings'

import { Unavailable, widgetShell, widgetSource, widgetTitle } from './widget'

// React Bits Pro card-9 ("Profile card with stats"), cut down to the weather in BOTICA's widget look (round 3, #66):
// an ink rule on top, the temperature in Archivo Black, today's high and low, the source. Not the ad frame: a widget
// is not an ad. The avatar, tags, buttons and icons are gone, so it needs no client code.

type Props = {
  id: string
  /** Already formatted; null when the last reading is too old or missing. */
  weather: { temperature: string; sky: string; high: string | null; low: string | null } | null
}

export default function Card9({ id, weather }: Props) {
  if (!weather) return <Unavailable id={id} name="Clima" />
  return (
    <li className={widgetShell}>
      <section aria-labelledby={id}>
        <h2 id={id} className="flex items-baseline justify-between gap-3 font-sans">
          <span className={widgetTitle}>Clima</span>
          <span className="text-[13px] text-ink/75">Santiago del Estero</span>
        </h2>
        <p className="mt-3 flex items-end gap-3">
          <span className="font-display text-[64px] leading-[0.85] tracking-[-0.04em] tabular-nums">
            {weather.temperature}
          </span>
          <span className="pb-1 text-[15px] leading-tight">{weather.sky}</span>
        </p>
        <p className="mt-3 flex items-baseline justify-between gap-3 text-[14px] tabular-nums">
          <span>
            {weather.high && (
              <>
                Máx. {weather.high} · Mín. {weather.low}
              </>
            )}
          </span>
          <a href={smnSite} className={widgetSource}>
            Fuente: SMN
          </a>
        </p>
      </section>
    </li>
  )
}
