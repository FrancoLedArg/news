'use client'
import { useLivePreviewContext } from '@payloadcms/ui'

/** The draft preview as a button with words, instead of Payload's small icon. */
export function PostPreviewButton() {
  const { previewURL } = useLivePreviewContext()
  if (!previewURL) return null
  return (
    <a
      className="btn btn--style-secondary btn--size-medium btn--withoutPopup"
      href={previewURL}
      target="_blank"
      rel="noreferrer"
      style={{ margin: 0 }}
    >
      Vista previa
    </a>
  )
}
