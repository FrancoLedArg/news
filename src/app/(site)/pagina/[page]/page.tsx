import { CountVisit } from '@/components/CountVisit'
import { PostList, readListPage } from '@/components/PostList'
import { SectionTab } from '@/components/SectionTab'
import { WithSideColumn } from '@/components/WithSideColumn'

// Also serves the Home page: next.config.ts rewrites / to /pagina/1.
// No pages at build time: each renders on its first visit, then stays cached until a save refreshes it (ADR 0013).
export async function generateStaticParams() {
  return []
}

export default async function HomePage({ params }: { params: Promise<{ page: string }> }) {
  const list = await readListPage((await params).page)
  return (
    <WithSideColumn>
      <PostList
        {...list}
        basePath=""
        heading={
          <SectionTab as="h1" className="mb-6">
            Lo último{list.current > 1 && ` · Página ${list.current} de ${list.last}`}
          </SectionTab>
        }
        empty={<p className="text-body">Todavía no hay notas.</p>}
      />
      <CountVisit />
    </WithSideColumn>
  )
}
