import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import './styles.css'

import { fontVariables } from '@/app/fonts'
import { Banner } from '@/components/Banner'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { env } from '@/config/env'

export const metadata: Metadata = {
  // Link previews need absolute image URLs (SITE_URL, required in production).
  metadataBase: new URL(env.SITE_URL),
  description: 'Noticias de Santiago del Estero.',
  title: 'Noticias',
}

export default function RootLayout({ children }: { children: ReactNode }) {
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
