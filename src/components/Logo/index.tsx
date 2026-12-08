/**
 * BOTICA in Archivo Black on an ink box (#89). Header size by default; size and colours change with utilities, e.g.
 * `text-[22px]` on phones, or `bg-paper text-ink` on the footer's ink band.
 */
export function Logo({ className = '' }: { className?: string }) {
  return <span className={`logo ${className}`}>BOTICA</span>
}
