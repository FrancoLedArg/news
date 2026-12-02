import type { Payload } from 'payload'

import type { Reading } from '../../src/payload-types.js'

/**
 * Puts the last readings and Redes back as a test found them. An update leaves out fields it is not given, so a reading
 * that had no time gets its time cleared, which the site shows as "no disponible".
 */
export const restoreReadings = (payload: Payload, before: Reading) =>
  payload.updateGlobal({
    slug: 'readings',
    data: {
      weather: { ...before.weather, readAt: before.weather?.readAt ?? null },
      dollar: { ...before.dollar, readAt: before.dollar?.readAt ?? null },
      social: {
        youtube: before.social?.youtube ?? null,
        instagram: before.social?.instagram ?? null,
        facebook: before.social?.facebook ?? null,
      },
    },
  })
