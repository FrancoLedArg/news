import Link from 'next/link'
import type { UIFieldServerProps } from 'payload'

import { adsMapPath } from '@/lib/adsMap'

/** The block form's read-only place on the site, with a link to the ads map, the only place that moves it. */
export async function BlockPlace({ data, payload }: UIFieldServerProps) {
  const { location, _order } = (data ?? {}) as { location?: string; _order?: string }
  let place = 'Va al final de esta ubicación.'
  if (location && _order) {
    const ahead = await payload.count({
      collection: 'blocks',
      where: { location: { equals: location }, _order: { less_than: _order } },
    })
    place = `Puesto ${ahead.totalDocs + 1} en esta ubicación.`
  }
  return (
    <div className="field-type">
      <p>
        {place} <Link href={`${payload.config.routes.admin}${adsMapPath}`}>Mover en el mapa</Link>
      </p>
    </div>
  )
}
