'use client'
import { useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

type Cover = { id: number; url: string; width?: number }

/** The cover photo chosen in the post form, read from the API: its preview URL and its width in pixels. */
export function useCoverImage() {
  const value = useFormFields(([fields]) => fields.coverImage?.value)
  const id =
    typeof value === 'object' && value
      ? (value as { id: number }).id
      : (value as number | undefined)
  const [loaded, setLoaded] = useState<Cover | null>(null)

  useEffect(() => {
    if (!id) return
    let live = true
    fetch(`/api/images/${id}?depth=0`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((img) => {
        const url = img?.sizes?.large?.url ?? img?.url
        if (live && url) setLoaded({ id, url, width: img.width })
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [id])

  return id && loaded?.id === id ? loaded : null
}

/** A large preview of the chosen cover photo under the field, so staff see the photo, not its file data (#70). */
export function CoverPreview() {
  const cover = useCoverImage()
  if (!cover) return null
  // eslint-disable-next-line @next/next/no-img-element -- admin preview of an uploaded file
  return <img src={cover.url} alt="" className="cover-preview" />
}
