'use client'
import { useAuth, useFormFields, useLivePreviewContext } from '@payloadcms/ui'
import { useEffect, useMemo, useRef, useState } from 'react'

import type { Category, Staff } from '../../payload-types'
import { readingTime } from '../../lib/readingTime'
import { idOf, useCoverImage, useDoc } from './CoverPreview'
import { useMissing } from './MissingList'
import type { PlaceName, PreviewMessage, PreviewPost } from './SitePlaces'

/** The post as typed in the form, with its photo, main category and author read from the API, as the site shows it. */
function usePreviewPost(): PreviewPost {
  const [title, highlight, summary, coverCaption, categories, body, author, publishedAt, slug] =
    useFormFields(([fields]) =>
      [
        'title',
        'highlight',
        'summary',
        'coverCaption',
        'categories',
        'body',
        'author',
        'publishedAt',
        'slug',
      ].map((name) => fields[name]?.value),
    )
  const { user } = useAuth<Staff>()
  const cover = useCoverImage()
  const category = useDoc<Category>('categories', idOf((categories as unknown[] | null)?.[0]))
  // The save hook sets the author when the post is created; until then it is whoever writes it.
  const postAuthor = useDoc<Staff>('staff', idOf(author))
  const minutes = useMemo(() => readingTime(body), [body])
  // A draft has no date yet; it gets the day it is published.
  const [today] = useState(() => new Date().toISOString())
  return {
    title: title as string,
    highlight: highlight as string,
    summary: summary as string,
    coverCaption: coverCaption as string,
    slug: slug as string,
    coverImage: cover ?? undefined,
    categories: category ? [category] : [],
    author: postAuthor ?? user,
    readingTime: minutes,
    publishedAt: (publishedAt as string) || today,
  }
}

/**
 * The site's preview page in a frame, drawing the post in the form in every place it appears (or only `places`),
 * live while staff type. A frame keeps the site's styles off the admin and gives the shapes their own screen width.
 */
export function SitePreview({ places, className }: { places?: PlaceName[]; className?: string }) {
  const post = usePreviewPost()
  const missing = useMissing()
  const data = JSON.stringify({ post, missing, places } satisfies PreviewMessage)
  const frame = useRef<HTMLIFrameElement>(null)
  const latest = useRef(data)

  // Every change is sent; the page also asks for the post once it is ready.
  useEffect(() => {
    latest.current = data
    frame.current?.contentWindow?.postMessage(data, location.origin)
  }, [data])
  useEffect(() => {
    const ready = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && e.data === 'ready')
        frame.current?.contentWindow?.postMessage(latest.current, location.origin)
    }
    addEventListener('message', ready)
    return () => removeEventListener('message', ready)
  }, [])

  return (
    <iframe ref={frame} src="/vista-previa" title="La nota en el sitio" className={className} />
  )
}

/** The "Vista previa" tab: a link to the draft's real page, then the post in every place it appears. */
export function PreviewTab() {
  const { previewURL } = useLivePreviewContext()
  return (
    <div className="field-type post-preview">
      {previewURL && (
        <a
          className="btn btn--style-secondary btn--size-medium"
          href={previewURL}
          target="_blank"
          rel="noreferrer"
        >
          Ver la página completa
        </a>
      )}
      <SitePreview className="post-preview__frame" />
    </div>
  )
}

/** Payload's preview button at the top: gone, its link lives in the "Vista previa" tab now (#79). */
export const NoPreviewButton = () => null
