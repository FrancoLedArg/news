import { Archivo, Archivo_Black } from 'next/font/google'

// One family for the site (#88): Archivo with its width axis (headlines 62%, labels 75%, text 100%).
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo' })
// The logo only.
const archivoBlack = Archivo_Black({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-archivo-black',
})

/** Put on <html>: the CSS variables --font-sans and --font-logo read. */
export const fontVariables = `${archivo.variable} ${archivoBlack.variable}`
