import { Archivo, Archivo_Black } from 'next/font/google'

// The site's fonts, loaded once and used through the theme tokens in (frontend)/styles.css.
const headline = Archivo_Black({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-archivo-black',
})
// The width axis too, for the expanded signs (.rotulo).
const text = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo' })

/** Put on <html> so the theme can use both fonts. */
export const fontVariables = `${headline.variable} ${text.variable}`
