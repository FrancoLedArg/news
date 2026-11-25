'use client'
import { useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

/** A large preview of the chosen cover photo under the field, so staff see the photo, not its file data (#70). */
export function CoverPreview() {
  const value = useFormFields(([fields]) => fields.coverImage?.value)
  const id =
    typeof value === 'object' && value
      ? (value as { id: number }).id
      : (value as number | undefined)
  const [loaded, setLoaded] = useState<{ id: number; url: string } | null>(null)

  useEffect(() => {
    if (!id) return
    let live = true
    fetch(`/api/images/${id}?depth=0`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((img) => {
        const url = img?.sizes?.large?.url ?? img?.url
        if (live && url) setLoaded({ id, url })
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [id])

  if (!id || loaded?.id !== id) return null
  // eslint-disable-next-line @next/next/no-img-element -- admin preview of an uploaded file
  return <img src={loaded.url} alt="" className="cover-preview" />
}
