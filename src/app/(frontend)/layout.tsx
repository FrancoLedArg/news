import React from 'react'
import './styles.css'

export const metadata = {
  // Link previews need absolute image URLs. shortcut: falls back to localhost, set SITE_URL before launch.
  metadataBase: new URL(process.env.SITE_URL || 'http://localhost:3000'),
  description: 'Noticias de Santiago del Estero.',
  title: 'Noticias',
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props

  return (
    <html lang="es">
      <body>
        <main>{children}</main>
      </body>
    </html>
  )
}
