import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '../(site)/styles.css'

import { fontVariables } from '@/app/fonts'

export const metadata: Metadata = {
  title: 'Vista previa · Panel de BOTICA',
  robots: { index: false, follow: false },
}

/**
 * Vista previa's root layout (#108): on the admin's address (staff only, src/proxy.ts), with the site's styles
 * instead of the admin's, so the post looks as readers will see it.
 */
export default function PreviewRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={fontVariables}>
      <body>{children}</body>
    </html>
  )
}
