import Link from 'next/link'

/** The body of every public "not found" page; the menu around it comes from the layout. */
export function NotFoundMessage({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-4">
        <Link href="/" className="underline">
          Volver a la portada
        </Link>
      </p>
    </div>
  )
}
