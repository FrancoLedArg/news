import { Banner } from '@/components/Banner'
import { PostList } from '@/components/PostList'
import { WithSideColumn } from '@/components/WithSideColumn'

// Also serves the Home page: next.config.ts rewrites / to /pagina/1.
// No pages at build time: each renders on its first visit, then stays cached until a save refreshes it (ADR 0003).
export async function generateStaticParams() {
  return []
}

export default async function HomePage({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params
  return (
    <>
      <Banner />
      <WithSideColumn>
        <PostList heading="Últimas notas" basePath="" page={page} />
      </WithSideColumn>
    </>
  )
}
