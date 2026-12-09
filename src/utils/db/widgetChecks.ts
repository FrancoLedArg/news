import { and, desc, eq } from 'drizzle-orm'

import { db } from '@/lib/db'
import { widgetChecks } from '@/lib/db/schema'
import {
  type Check,
  type Dollar,
  readDollar,
  readWeather,
  serviceStatus,
  type Weather,
} from '@/utils/readings'
import { refreshSite } from '@/utils/refreshSite'
import { cache } from 'react'

type Widget = (typeof widgetChecks.$inferSelect)['widget']
type NewCheck =
  | { widget: 'weather'; checkedAt: Date; ok: true; data: Weather }
  | { widget: 'dollar'; checkedAt: Date; ok: true; data: Dollar }
  | { widget: Widget; checkedAt: Date; ok: false; error: string }

/** Saves one call to SMN or DolarApi, good or failed (#166). */
export async function addWidgetCheck(check: NewCheck) {
  await db.insert(widgetChecks).values(check)
  refreshSite()
}

async function lastGood<T>(widget: Widget): Promise<Check<T> | undefined> {
  const [row] = await db
    .select({ data: widgetChecks.data, checkedAt: widgetChecks.checkedAt })
    .from(widgetChecks)
    .where(and(eq(widgetChecks.widget, widget), eq(widgetChecks.ok, true)))
    .orderBy(desc(widgetChecks.checkedAt))
    .limit(1)
  return row && { data: row.data as T, checkedAt: row.checkedAt }
}

/** The newest good reading of each widget, which the site shows (src/utils/readings.ts decides if still fresh). */
// cache(): the menu and the side column may each draw both widgets while one page renders.
export const lastGoodReadings = cache(async () => {
  const [weather, dollar] = await Promise.all([
    lastGood<Weather>('weather'),
    lastGood<Dollar>('dollar'),
  ])
  return { weather, dollar }
})

/**
 * Each source's health for the admin (Datos del sitio #182, start screen #183): its last good reading, and `down`
 * ("Caído desde `time`") once that reading is over 1 hour old. `time` is the reading's, with the day if not today.
 */
export async function widgetHealth(now = new Date()) {
  const { weather, dollar } = await lastGoodReadings()
  return {
    weather: { reading: weather, ...serviceStatus(weather?.checkedAt, now) },
    dollar: { reading: dollar, ...serviceStatus(dollar?.checkedAt, now) },
  }
}

/**
 * The timer's work (ADR 0013): calls SMN, then DolarApi, and saves one check row for each, good or failed. A
 * failure means an error answer, over 15 seconds, or unreadable data; it never stops the other source.
 */
export async function checkWidgets(now = new Date()) {
  const check = async <T extends Weather | Dollar>(
    widget: Widget,
    read: () => Promise<T>,
  ): Promise<boolean> => {
    try {
      const data = await read()
      await addWidgetCheck({ widget, checkedAt: now, ok: true, data } as NewCheck)
      return true
    } catch (error) {
      // shortcut: errors only reach the server log and the table; report them to Sentry once that is set up.
      console.error(`Could not read the ${widget}`, error)
      const message = error instanceof Error ? error.message : String(error)
      await addWidgetCheck({ widget, checkedAt: now, ok: false, error: message })
      return false
    }
  }
  const weather = await check('weather', () => readWeather(now))
  const dollar = await check('dollar', readDollar)
  return { weather, dollar }
}
