import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { adsMapPath, readAdsMap } from '@/lib/adsMap'
import { menuCategories } from '@/lib/menuCategories'

import { AdsMap } from './AdsMap'

/** The ads map: the site's layout with its blocks, where staff create, move and delete them. */
export async function AdsMapView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult
  const { payload, user } = req
  // Payload doesn't protect custom views.
  if (!user)
    redirect(`${payload.config.routes.admin}/login?redirect=${encodeURIComponent(adsMapPath)}`)
  const [map, categories] = await Promise.all([readAdsMap(payload), menuCategories(payload)])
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
      <Gutter>
        <h1>Mapa de publicidad</h1>
        {/* After a save the version changes, so the map starts again from what was saved. */}
        <AdsMap key={map.version} {...map} menu={categories.main.map((c) => c.name)} />
      </Gutter>
    </DefaultTemplate>
  )
}
