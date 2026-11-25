import config from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'
import './styles.css'

import { Banner } from '@/components/Banner'
import { siteName } from '@/components/Logo'
import { PreviewBar } from '@/components/PreviewBar'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { menuCategories } from '@/lib/menuCategories'

import { fontVariables } from '../fonts'

export const metadata = {
  // Link previews need absolute image URLs. shortcut: falls back to localhost, set SITE_URL before launch.
  metadataBase: new URL(process.env.SITE_URL || 'http://localhost:3000'),
  description: 'Noticias de Santiago del Estero.',
  title: siteName,
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props
  const menu = await menuCategories(await getPayload({ config }))

  return (
    <html lang="es" className={fontVariables}>
      <body>
        <a
          href="#contenido"
          className="rotulo sr-only bg-marker px-3 py-2 text-[12px] text-ink focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-60"
        >
          Saltar al contenido
        </a>
        <PreviewBar />
        <SiteHeader menu={menu} />
        <Banner />
        <main id="contenido">{children}</main>
        <SiteFooter categories={menu.all} />
      </body>
    </html>
  )
}
