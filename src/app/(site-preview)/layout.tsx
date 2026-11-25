import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '../(frontend)/styles.css'

import { fontVariables } from '../fonts'

export const metadata: Metadata = { title: 'Vista previa', robots: { index: false } }

// The post form's preview frame (#79): the site's styles and fonts, without its header, footer or database reads.
export default function SitePreviewLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={fontVariables}>
      <body>{children}</body>
    </html>
  )
}
