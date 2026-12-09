import Link from 'next/link'

/** The body of every public "not found" page, in the site's type and button; the menu comes from the layout. */
export function NotFoundMessage({ title }: { title: string }) {
  return (
    <div className="page grid justify-items-start gap-5 pt-10 pb-16">
      <h1 className="headline text-title">{title}</h1>
      <Link href="/" className="btn">
        Volver a la portada
      </Link>
    </div>
  )
}
