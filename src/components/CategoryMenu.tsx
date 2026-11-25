'use client'

import { ArrowRight } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import Link from 'next/link'
import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'

import type { Menu } from '@/lib/menuCategories'

const expo = [0.16, 1, 0.3, 1] as const
// Accents don't make their own letter, Ñ does.
const letter = (name: string) =>
  name[0].toUpperCase() === 'Ñ' ? 'Ñ' : name.normalize('NFD')[0].toUpperCase()

/**
 * "Secciones" and the sheet it unrolls under the header: the 6 main categories, each with its newest post, then
 * every category A to Z. Esc closes it and puts focus back on the button.
 */
export function CategoryMenu({ main, all }: Menu) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const firstLink = useRef<HTMLAnchorElement>(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    if (!open) return
    firstLink.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // The header stays across pages, so following a link in the sheet must close it.
  const closeOnLink = (e: MouseEvent) => {
    if ((e.target as Element).closest('a')) setOpen(false)
  }

  const fade = reduce
    ? {}
    : {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.3 },
      }
  const unroll = reduce
    ? {}
    : {
        initial: { clipPath: 'inset(0 0 100% 0)' },
        animate: { clipPath: 'inset(0 0 0% 0)', transition: { duration: 0.55, ease: expo } },
        exit: {
          clipPath: 'inset(0 0 100% 0)',
          transition: { duration: 0.25, ease: [0.7, 0, 0.84, 0] as const },
        },
      }

  const groups: [string, Menu['all']][] = []
  for (const category of all) {
    const last = groups.at(-1)
    if (last?.[0] === letter(category.name)) last[1].push(category)
    else groups.push([letter(category.name), [category]])
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={id}
        className="rotulo ml-auto flex h-11 shrink-0 cursor-pointer items-center gap-2.5 border-2 border-ink px-4 text-[12px] transition-colors duration-200 hover:bg-ink hover:text-paper active:translate-y-px aria-expanded:bg-ink aria-expanded:text-paper motion-reduce:transition-none"
      >
        Secciones
        {/* A plus that turns into a cross. */}
        <span
          aria-hidden="true"
          className={`relative block size-3 transition-transform duration-300 ease-out motion-reduce:transition-none ${open ? 'rotate-45' : ''}`}
        >
          <span className="absolute inset-x-0 top-1/2 h-[2.5px] -translate-y-1/2 bg-current" />
          <span className="absolute inset-y-0 left-1/2 w-[2.5px] -translate-x-1/2 bg-current" />
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            key="scrim"
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="absolute inset-x-0 top-full z-30 h-svh bg-ink/45"
            {...fade}
          />
        )}
        {open && (
          <motion.nav
            key="sheet"
            id={id}
            aria-label="Secciones"
            onClick={closeOnLink}
            className="absolute inset-x-0 top-full z-40 max-h-[calc(100svh-4rem)] overflow-y-auto overscroll-contain border-b-[6px] border-ink bg-paper text-ink"
            {...unroll}
          >
            <div className="mx-auto max-w-page px-4 pt-6 pb-6 sm:px-6 lg:px-8 lg:pt-10">
              <ul aria-label="Principales" className="border-b-2 border-ink">
                {main.map((category, i) => (
                  <li
                    key={category.id}
                    className="flex flex-col gap-1.5 border-t-2 border-ink py-3 lg:flex-row lg:items-baseline lg:justify-between lg:gap-8"
                  >
                    <Link
                      ref={i === 0 ? firstLink : undefined}
                      href={`/categoria/${category.slug}`}
                      className="group flex items-center justify-between gap-4 font-display text-headline-md lg:text-headline-lg"
                    >
                      <span className="sweep-band">{category.name}</span>
                      <ArrowRight
                        aria-hidden="true"
                        strokeWidth={2.5}
                        className="size-5 shrink-0 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none lg:hidden"
                      />
                    </Link>
                    <Link
                      href={`/nota/${category.newest.slug}`}
                      className="group min-w-0 text-[15px] leading-snug text-ink/75 hover:text-ink lg:max-w-1/2 lg:truncate"
                    >
                      <span className="sr-only">Lo último: </span>
                      <span className="sweep-band">{category.newest.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="flex items-baseline justify-between gap-4 pt-8 pb-5">
                <p className="font-display text-headline-sm">De la A a la Z</p>
                <p className="text-[14px] text-ink/75">
                  {all.length} {all.length === 1 ? 'sección' : 'secciones'}
                </p>
              </div>
              <ul
                aria-label="De la A a la Z"
                className="columns-2 gap-x-8 sm:columns-3 lg:columns-6"
              >
                {groups.map(([initial, categories]) => (
                  <li key={initial} className="mb-6 break-inside-avoid">
                    <p
                      aria-hidden="true"
                      className="border-b-2 border-ink pb-1.5 font-display text-headline-xs leading-none"
                    >
                      {initial}
                    </p>
                    <ul className="mt-1.5">
                      {categories.map((category) => (
                        <li key={category.id}>
                          <Link
                            href={`/categoria/${category.slug}`}
                            className="group inline-flex min-h-9 items-center text-[15px] leading-snug font-medium"
                          >
                            <span className="sweep-band">{category.name}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  )
}
