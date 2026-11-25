import type { Metadata } from 'next'
import './(frontend)/styles.css'

import { Logo } from '@/components/Logo'
import { NotFoundMessage } from '@/components/NotFoundMessage'

import { fontVariables } from './fonts'

export const metadata: Metadata = { title: 'Página no encontrada' }

// Addresses that match no route. Only the logo, no menu, so bots probing random URLs never touch the database.
export default function GlobalNotFound() {
  return (
    <html lang="es" className={fontVariables}>
      <body>
        <header className="border-b-2 border-ink">
          <div className="mx-auto flex h-16 max-w-page items-center px-4 sm:px-6 lg:px-8">
            <Logo />
          </div>
        </header>
        <main>
          <NotFoundMessage title="Página no encontrada" />
        </main>
      </body>
    </html>
  )
}
