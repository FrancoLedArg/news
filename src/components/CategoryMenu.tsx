import config from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'

import { menuCategories } from '@/lib/menuCategories'

/** The menu at the top of every public page: the site's name, then the categories readers can browse. */
export async function CategoryMenu() {
  const categories = await menuCategories(await getPayload({ config }))

  return (
    <header className="border-b border-neutral-200">
      <nav aria-label="Categorías" className="mx-auto max-w-5xl px-4 py-4">
        <Link href="/" className="text-2xl font-bold">
          Noticias
        </Link>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {categories.map((category) => (
            <li key={category.id}>
              <Link href={`/categoria/${category.slug}`} className="hover:underline">
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
