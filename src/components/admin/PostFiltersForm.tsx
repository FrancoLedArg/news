'use client'
import { SelectInput, useListQuery } from '@payloadcms/ui'
import { usePathname } from 'next/navigation'
import type { OptionObject, Where } from 'payload'

import { type PostStatus, postStatusLabels, postStatusWhere } from '@/lib/postStatus'

const all = 'all'
const statusOptions: OptionObject[] = [
  { label: 'Todas', value: all },
  { label: 'Borradores', value: 'draft' },
  { label: 'Pendientes', value: 'pending' },
  { label: 'Publicadas', value: 'published' },
]
const statuses = Object.keys(postStatusLabels) as PostStatus[]

// The address turns every value into text (false → "false", 5 → "5"), so compare conditions as text.
const asText = (where: Where) =>
  JSON.stringify(where, (_, v) => (typeof v === 'object' ? v : String(v)))

/** The two selects, kept in Payload's own list query (the address), so paging and search keep them. */
export function PostFiltersForm({ categories }: { categories: OptionObject[] }) {
  const { query, handleWhereChange } = useListQuery()
  const pathname = usePathname()
  if (pathname.endsWith('/trash')) return null

  const conditions = (query.where?.and ?? []) as Where[]
  const current = conditions.map(asText)
  const status =
    statuses.find((s) => postStatusWhere[s].every((c) => current.includes(asText(c)))) ?? all
  const category = String(
    (conditions.find((c) => c.categories)?.categories as { in?: unknown[] } | undefined)?.in?.[0] ??
      all,
  )

  const apply = (nextStatus: string, nextCategory: string) => {
    const and: Where[] = [
      ...(nextStatus === all ? [] : postStatusWhere[nextStatus as PostStatus]),
      ...(nextCategory === all ? [] : [{ categories: { in: [nextCategory] } }]),
    ]
    void handleWhereChange?.(and.length ? { and } : {})
  }
  const picked = (option: unknown) => String((option as OptionObject).value)

  return (
    <div className="post-filters">
      <SelectInput
        name="estado"
        path="estado"
        label="Estado"
        options={statusOptions}
        value={status}
        isClearable={false}
        onChange={(option) => apply(picked(option), category)}
      />
      <SelectInput
        name="categoria"
        path="categoria"
        label="Categoría"
        options={[{ label: 'Todas', value: all }, ...categories]}
        value={category}
        isClearable={false}
        onChange={(option) => apply(status, picked(option))}
      />
    </div>
  )
}
