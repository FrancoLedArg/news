import Link from 'next/link'

/** The publication's name, as readers see it in the logo, the page title and the footer. */
export const siteName = 'BOTICA'

/** BOTICA's logo (logo A, #65): the name in Archivo Black caps on a solid box, linking to Home. */
export function Logo({
  inverted = false,
  className = '',
}: {
  inverted?: boolean
  className?: string
}) {
  return (
    <Link href="/" aria-label={`${siteName}, portada`} className={`group shrink-0 ${className}`}>
      {/* Hover: the box lifts off the page like a clipping, with a hard red shadow. */}
      <span
        className={`block px-3 pt-1.5 pb-2 font-display text-[26px] leading-none tracking-[-0.02em] transition-[translate,box-shadow] duration-200 ease-out group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-hover:shadow-[4px_4px_0_var(--hot)] motion-reduce:transition-none ${
          inverted ? 'bg-paper text-ink' : 'bg-ink text-paper'
        }`}
      >
        {siteName}
      </span>
    </Link>
  )
}
