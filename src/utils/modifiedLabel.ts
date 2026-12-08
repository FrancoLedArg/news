import { ageLabel } from '@/utils/ageLabel'

/** The line under a saved thing's name (#152): "Modificado hace 2 h", "Modificado ayer", "Modificado el 24 nov". */
export function modifiedLabel(updatedAt: Date, now: Date) {
  const { text } = ageLabel(updatedAt, now)
  if (text.startsWith('Hace') || text === 'Ayer') return `Modificado ${text.toLowerCase()}`
  return `Modificado el ${text}`
}
