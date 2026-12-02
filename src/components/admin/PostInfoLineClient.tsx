'use client'
import { useFormFields } from '@payloadcms/ui'

import { timeZone } from '@/lib/blockStatus'
import { readingMinutes } from '@/lib/readingMinutes'

// "26/11/2026, 08:10"
const dateTime = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'short',
  timeStyle: 'short',
  hourCycle: 'h23',
  timeZone,
}).format

/** The author line as the form fills it: the date, minutes and address follow the saves and the typing. */
export function PostInfoLineClient({ author }: { author: string }) {
  const { publishedAt, slug, body } = useFormFields(([fields]) => ({
    publishedAt: fields.publishedAt?.value,
    slug: fields.slug?.value,
    body: fields.body?.value,
  }))
  return (
    <div className="post-info" aria-label="Datos de la nota">
      <span>
        Escrita por <b>{author}</b>
      </span>
      <span>
        {typeof publishedAt === 'string'
          ? `Publicada el ${dateTime(new Date(publishedAt))}`
          : 'Sin publicar'}
      </span>
      <span>{readingMinutes(body)} min de lectura</span>
      {typeof slug === 'string' && slug && (
        <span className="post-info__slug" title={`/nota/${slug}`}>
          /nota/{slug}
        </span>
      )}
    </div>
  )
}
