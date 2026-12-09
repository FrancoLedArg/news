import { WidgetCard, WidgetSource } from '@/components/WidgetCard'
import { lastGoodReadings } from '@/utils/db/widgetChecks'
import { smnSite, weatherToShow } from '@/utils/readings'

import { SkyDrawing } from './SkyDrawing'
import { skyKind } from './skyKind'
import { widgetNames } from '@/utils/blockInput'

/** The weather widget, design C (#93): a sky drawing beside the big temperature, then sky, high and low, and SMN. */
export async function WeatherWidget() {
  // shortcut: "how fresh" is judged when the cached page is built, so it can be up to 30 minutes late (ADR 0013);
  // move the stale check into a small client part, as FreshAge does, if readers notice.
  const weather = weatherToShow((await lastGoodReadings()).weather, new Date())
  return (
    <WidgetCard title={widgetNames.weather}>
      <p className="text-meta text-muted">Santiago del Estero</p>
      {weather ? (
        <>
          <div className="mt-1.5 mb-2.5 flex items-center gap-3.5">
            <SkyDrawing kind={skyKind(weather.sky)} />
            <p className="headline text-weather leading-[.9] tracking-[-0.02em]">
              {weather.temperature}
            </p>
          </div>
          <p className="text-sky font-medium text-ink">{weather.sky}</p>
          {weather.high && weather.low && (
            <p className="text-table text-muted">
              Máx. {weather.high} · Mín. {weather.low}
            </p>
          )}
        </>
      ) : (
        <p className="mt-3 text-table text-ink">Clima no disponible por el momento.</p>
      )}
      <WidgetSource>
        <a href={smnSite} className="hover:underline">
          Fuente: SMN
        </a>
        {weather && ` · ${weather.time}`}
      </WidgetSource>
    </WidgetCard>
  )
}
