'use client'
// The end of a post: "Terminaste." and the ways to pass it on. Readers arrive from WhatsApp, so WhatsApp leads.
// No React Bits Pro piece shares, so this is ours (round 3), drawn with the post page's (blog-13) parts.
import { Check, Link2, Share2 } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'

// Signs in Archivo Expanded (.rotulo). Hover fills, press sinks a pixel. Focus shows the site's own mark.
const button =
  'rotulo inline-flex h-12 cursor-pointer items-center justify-center gap-2.5 px-5 text-[12px] transition-[background-color,color,transform] duration-150 active:translate-y-px'
const quiet = `${button} border-2 border-ink hover:bg-ink hover:text-paper`

// Brand glyphs, drawn in the same 2px stroke as the other icons (lucide dropped brand icons).
function WhatsAppIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.3z" />
      <path
        d="M9 8.5c0 3.5 2.5 6.5 6.5 6.5l.9-1.6-2-1-.9.8c-1-.4-2.3-1.7-2.7-2.7l.8-.9-1-2L9 8.5z"
        strokeWidth={1.5}
      />
    </svg>
  )
}
function FacebookIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="square"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M15.5 3.5H13A3.5 3.5 0 0 0 9.5 7v13.5M6.5 11h8" />
    </svg>
  )
}

const noop = () => () => {}

export function Share({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false)
  // The phone's own share sheet exists only in the browser, and not in every one; the server renders without it.
  const native = useSyncExternalStore(
    noop,
    () => typeof navigator.share === 'function',
    () => false,
  )
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2500)
    return () => clearTimeout(t)
  }, [copied])

  const text = `${title} ${url}`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      // shortcut: no clipboard (plain http, old browsers) gives no feedback, select the link instead if readers miss it.
    }
  }

  return (
    <section aria-labelledby="pasala" className="mt-14 border-t-[6px] border-ink pt-7">
      <h2 id="pasala" className="text-headline-md text-balance lg:text-[40px]">
        Terminaste. <mark className="marker">Pasala.</mark>
      </h2>
      <p className="mt-3 max-w-[34rem] text-[17px] leading-[1.5] text-ink/85">
        ¿Conocés a alguien que la tiene que leer? Mandásela.
      </p>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener"
          className={`${button} col-span-2 bg-ink text-paper hover:bg-marker hover:text-ink sm:col-span-1 sm:px-6`}
        >
          <WhatsAppIcon /> Mandala por WhatsApp
          <span className="sr-only"> (se abre en una pestaña nueva)</span>
        </a>
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noopener"
          className={quiet}
        >
          <FacebookIcon /> Facebook
          <span className="sr-only"> (se abre en una pestaña nueva)</span>
        </a>
        <button type="button" onClick={copy} className={`${quiet} ${copied ? 'bg-marker' : ''}`}>
          {copied ? (
            <Check className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          ) : (
            <Link2 className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          )}
          {copied ? 'Copiado' : 'Copiar link'}
        </button>
        {native && (
          <button
            type="button"
            onClick={() => navigator.share({ title, url }).catch(() => {})}
            className={`${quiet} col-span-2 sm:col-span-1`}
          >
            <Share2 className="h-5 w-5" strokeWidth={2} aria-hidden="true" /> Otras apps
          </button>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {copied ? 'Link copiado' : ''}
      </p>
    </section>
  )
}
