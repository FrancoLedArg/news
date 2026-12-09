'use client'

import { Facebook02Icon, Link01Icon, Share03Icon, WhatsappIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { type ReactNode, useState, useSyncExternalStore } from 'react'

import type { Network } from '@/utils/readerCounts'

// From 900px the buttons show their names; under it, icons only (the names stay for screen readers).
const button =
  'inline-flex size-11 items-center justify-center gap-2.5 border-2 border-ink min-[900px]:w-auto min-[900px]:px-[18px]'
const plain = `${button} hover:bg-ink hover:text-paper`
const name = 'label text-tab max-[899px]:sr-only'

function Content({ icon, children }: { icon: IconSvgElement; children: ReactNode }) {
  return (
    <>
      <HugeiconsIcon icon={icon} size={18} strokeWidth={2} aria-hidden />
      <span className={name}>{children}</span>
    </>
  )
}

const noStore = () => () => {}

/**
 * "Compartí esta nota" (#92): WhatsApp, Facebook and Copiar enlace; on phones also the phone's own share menu, when
 * the browser has one. Each click is counted on /count (ADR 0010), except in the admin's Vista previa (`counted`
 * false). `className` draws the frame around it.
 */
export function ShareStrip({
  post,
  url,
  title,
  counted,
  className = '',
}: {
  post: number
  url: string
  title: string
  counted: boolean
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  const canShare = useSyncExternalStore(
    noStore,
    () => 'share' in navigator,
    () => false,
  )
  const count = (network: Network) =>
    counted && navigator.sendBeacon('/count', JSON.stringify({ post, network }))

  async function copy() {
    count('copy')
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // No clipboard (an old browser or no permission): the address bar still has the link.
    }
  }

  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-5 gap-y-3 ${className}`}>
      <span className="label text-tab text-ink">Compartí esta nota</span>
      <div className="flex gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => count('whatsapp')}
          className={`${button} bg-ink text-paper hover:bg-paper hover:text-ink`}
        >
          <Content icon={WhatsappIcon}>WhatsApp</Content>
        </a>
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => count('facebook')}
          className={plain}
        >
          <Content icon={Facebook02Icon}>Facebook</Content>
        </a>
        <button type="button" onClick={copy} className={`${plain} cursor-pointer`}>
          <Content icon={Link01Icon}>{copied ? 'Enlace copiado' : 'Copiar enlace'}</Content>
        </button>
        <span role="status" className="sr-only">
          {copied && 'Enlace copiado'}
        </span>
        {canShare && (
          <button
            type="button"
            onClick={() => {
              count('device')
              // The reader closing the menu rejects the promise; nothing to do.
              navigator.share({ title, url }).catch(() => {})
            }}
            className={`${plain} cursor-pointer min-[900px]:hidden`}
          >
            <Content icon={Share03Icon}>Compartir</Content>
          </button>
        )}
      </div>
    </div>
  )
}
