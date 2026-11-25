import type { UIFieldServerProps } from 'payload'

const formatDate = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'long',
  timeZone: 'America/Argentina/Buenos_Aires',
}).format

/** Author, date and address as plain text: staff never edit them, the save hook sets them. */
export async function PostInfo({ data, payload }: UIFieldServerProps) {
  const { author, publishedAt, slug } = (data ?? {}) as {
    author?: number | { name?: string } | null
    publishedAt?: string | null
    slug?: string | null
  }
  const authorName =
    typeof author === 'number'
      ? (await payload.findByID({ collection: 'staff', id: author, depth: 0 })).name
      : author?.name

  return (
    <div className="field-type post-info">
      <p>
        {publishedAt ? (
          <>
            Publicada el <b>{formatDate(new Date(publishedAt))}</b>
          </>
        ) : (
          'Todavía no se publicó.'
        )}
      </p>
      {authorName && <p>Escrita por {authorName}</p>}
      {slug && (
        <p>
          Dirección: /nota/{slug}
          {!publishedAt && ' (queda fija al publicar)'}
        </p>
      )}
    </div>
  )
}
