import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './styles.css'

import { fontVariables } from '@/app/fonts'

import { ThemeProvider } from './ThemeProvider'

export const metadata: Metadata = {
  title: { template: '%s · Panel de BOTICA', default: 'Panel de BOTICA' },
  // The admin is for staff only.
  robots: { index: false, follow: false },
}

/** The admin's root layout (#171): its own <html> and styles, served on the admin's address (src/proxy.ts). */
export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    // next-themes sets the class before React loads (#170).
    <html lang="es" className={fontVariables} suppressHydrationWarning>
      <body>
        {/* Claro / Oscuro / Del sistema, saved per browser (the user menu's Tema). */}
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
