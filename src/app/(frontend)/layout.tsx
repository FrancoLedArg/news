import React from 'react'
import './styles.css'

export const metadata = {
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
