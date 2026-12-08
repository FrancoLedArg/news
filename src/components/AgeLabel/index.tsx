import { FreshAge } from './FreshAge'

/**
 * "Hace 40 min", "Hace 2 h", "Ayer", "24 nov", with a small red square under one hour (#89). The server writes it
 * and the browser corrects it on load. Server-only: from a client component, render FreshAge with the server's time.
 */
export function AgeLabel({ published }: { published: Date | string }) {
  return <FreshAge published={new Date(published).toISOString()} now={new Date().toISOString()} />
}
