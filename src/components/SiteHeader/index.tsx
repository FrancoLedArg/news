import { YoutubeIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import Link from 'next/link'

import { DollarWidget } from '@/components/DollarWidget'
import { Logo } from '@/components/Logo'
import { MostReadWidget } from '@/components/MostReadWidget'
import { WeatherWidget } from '@/components/WeatherWidget'
import { categoriesAZ } from '@/utils/db/categories'
import { readSocialLinks } from '@/utils/db/socialLinks'

import { Menu } from './Menu'

/**
 * The sticky bar on every public page (#90, #93): the logo, the client's YouTube channel (from Datos del sitio,
 * hidden when empty) and the Menú button. 66px tall on desktop: the side column's sticky offset counts on it.
 */
export async function SiteHeader() {
  const [categories, socialLinks] = await Promise.all([categoriesAZ(), readSocialLinks()])
  const youtube = socialLinks.find((link) => link.network === 'youtube')?.url

  return (
    <header className="sticky top-[env(safe-area-inset-top,0px)] z-50 border-b-2 border-ink bg-paper">
      <div className="page flex h-14 items-center gap-3 min-[900px]:h-16 min-[900px]:gap-5">
        <Link href="/" aria-label="BOTICA, portada" className="shrink-0">
          <Logo className="max-[899px]:px-2.5 max-[899px]:pt-[5px] max-[899px]:pb-[7px] max-[899px]:text-logo-phone" />
        </Link>
        <div className="ml-auto flex items-center gap-[18px]">
          {youtube && (
            <>
              <a
                href={youtube}
                className="group label inline-flex h-11 items-center gap-1.5 px-2 text-tab text-ink max-[899px]:hidden"
              >
                <span className="sweep">YouTube</span>
                <span aria-hidden className="text-ad-tag opacity-60">
                  ↗
                </span>
              </a>
              <a
                href={youtube}
                aria-label="YouTube, canal de BOTICA"
                className="inline-grid size-11 place-items-center text-ink min-[900px]:hidden"
              >
                <HugeiconsIcon icon={YoutubeIcon} size={26} aria-hidden />
              </a>
            </>
          )}
          <Menu
            categories={categories}
            mostRead={<MostReadWidget />}
            weather={<WeatherWidget />}
            dollar={<DollarWidget />}
          />
        </div>
      </div>
    </header>
  )
}
