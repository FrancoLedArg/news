import { AgeLabel } from '@/components/AgeLabel'

/** A card's category and age (#91): "POLICIALES · Hace 2 h". The category is the post's first one (#94). */
export function CardTags({
  category,
  published,
}: {
  category: string | null
  published: Date | null
}) {
  return (
    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-meta text-muted">
      {category && <span className="label text-ink">{category}</span>}
      {published && (
        <span>
          {category && '· '}
          <AgeLabel published={published} />
        </span>
      )}
    </p>
  )
}
