import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import type { ReactNode } from 'react'

import { adsMapPath, endedAdsPath, readAdsMap } from '@/lib/adsMap'

import { AdsMap, EndedAds } from './AdsMap'

async function AdsPage(
  { initPageResult, params, searchParams }: AdminViewServerProps,
  path: string,
  render: (map: Awaited<ReturnType<typeof readAdsMap>>, admin: string) => ReactNode,
) {
  const { req, locale, permissions, visibleEntities } = initPageResult
  const { payload, user } = req
  const admin = payload.config.routes.admin
  // Payload doesn't protect custom views.
  if (!user) redirect(`${admin}/login?redirect=${encodeURIComponent(path)}`)
  const map = await readAdsMap(payload, new Date())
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
      <Gutter>{render(map, admin)}</Gutter>
    </DefaultTemplate>
  )
}

/** Publicidad: the site's outline with its blocks, where staff add, edit and order them (#111). */
export const AdsMapView = (props: AdminViewServerProps) =>
  AdsPage(props, adsMapPath, (map, admin) => (
    <AdsMap
      banner={map.banner}
      side={map.side}
      endedCount={map.ended.length}
      endedHref={`${admin}${endedAdsPath}`}
    />
  ))

/** Terminadas: ended ads, kept as a record. */
export const EndedAdsView = (props: AdminViewServerProps) =>
  AdsPage(props, endedAdsPath, (map, admin) => (
    <EndedAds blocks={map.ended} backHref={`${admin}${adsMapPath}`} />
  ))
