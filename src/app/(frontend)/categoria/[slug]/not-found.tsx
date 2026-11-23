import Link from 'next/link'

export default function CategoryNotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-3xl font-bold">Categoría no encontrada</h1>
      <p className="mt-4">
        <Link href="/" className="underline">
          Volver a la portada
        </Link>
      </p>
    </div>
  )
}
