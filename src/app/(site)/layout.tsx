import React from 'react'
import './styles.css'

import { fontVariables } from '@/app/fonts'
import { Banner } from '@/components/Banner'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { env } from '@/config/env'

export const metadata = {
  // Link previews need absolute image URLs. shortcut: falls back to localhost, set SITE_URL before launch.
  metadataBase: new URL(env.SITE_URL),
  description: 'Noticias de Santiago del Estero.',
  title: 'Noticias',
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props

  return (
    <html lang="es" className={fontVariables}>
      <body>
        <SiteHeader />
        <Banner />
        <main>{children}</main>
        <SiteFooter />
      </body>
    </html>
  )
}
