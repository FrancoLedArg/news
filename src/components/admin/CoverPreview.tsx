'use client'
import { useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import type { Image } from '../../payload-types'

/** An id from a relationship field's value, which holds an id or, at times, the document. */
export const idOf = (value: unknown) =>
  typeof value === 'object' && value
    ? (value as { id: number }).id
    : (value as number | null | undefined)

/** One document read from the API, as staff see it. Read again each time the calling component mounts. */
export function useDoc<T extends { id: number }>(
  collection: string,
  id: number | null | undefined,
) {
  const [loaded, setLoaded] = useState<T | null>(null)

  useEffect(() => {
    if (!id) return
    let live = true
    fetch(`/api/${collection}/${id}?depth=0`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((doc) => {
        if (live && doc) setLoaded(doc)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [collection, id])

  return id && loaded?.id === id ? loaded : null
}

/** The cover photo chosen in the post form, read from the API. */
export function useCoverImage() {
  const value = useFormFields(([fields]) => fields.coverImage?.value)
  return useDoc<Image>('images', idOf(value))
}

/** A large preview of the chosen cover photo under the field, so staff see the photo, not its file data (#70). */
export function CoverPreview() {
  const cover = useCoverImage()
  const url = cover?.sizes?.large?.url ?? cover?.url
  if (!url) return null
  // eslint-disable-next-line @next/next/no-img-element -- admin preview of an uploaded file
  return <img src={url} alt="" className="cover-preview" />
}
