import type { Metadata } from 'next'
import './(frontend)/styles.css'

import { fontVariables } from '@/app/fonts'
import { NotFoundMessage } from '@/components/NotFoundMessage'

export const metadata: Metadata = { title: 'Página no encontrada' }

// Addresses that match no route. No menu, so bots probing random URLs never touch the database.
export default function GlobalNotFound() {
  return (
    <html lang="es" className={fontVariables}>
      <body>
        <main>
          <NotFoundMessage title="Página no encontrada" />
        </main>
      </body>
    </html>
  )
}
