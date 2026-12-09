import { Facebook02Icon, InstagramIcon, YoutubeIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import Link from 'next/link'

import { Logo } from '@/components/Logo'
import { readSocialLinks } from '@/utils/db/socialLinks'

// The fixed pages don't exist yet (#101 waits on the client): 404s until then, and #101 may change the addresses.
const newsroom = [
  ['Sobre nosotros', '/sobre-nosotros'],
  ['Publicidad', '/publicidad'],
  ['Contacto', '/contacto'],
]
const legal = [
  ['Términos y condiciones', '/terminos-y-condiciones'],
  ['Política de privacidad', '/politica-de-privacidad'],
]
const networks = {
  youtube: { name: 'YouTube', icon: YoutubeIcon },
  instagram: { name: 'Instagram', icon: InstagramIcon },
  facebook: { name: 'Facebook', icon: Facebook02Icon },
}

const link =
  'group inline-flex min-h-[38px] items-center gap-2.5 text-footer leading-[1.3] font-medium hover:text-ink focus-visible:text-ink'
// The highlighter covers the whole text here: the board's lower band left ink letters unreadable on the ink band.
const sweep = 'sweep bg-[linear-gradient(var(--color-marker),var(--color-marker))]'
const heading = 'label mb-5 text-on-ink-dim'
// Thin light lines between the columns on desktop, above the groups on phones.
const column =
  'border-paper/20 max-[899px]:border-t max-[899px]:pt-6 min-[900px]:border-l min-[900px]:pl-7'

function Links({ label, items }: { label: string; items: string[][] }) {
  return (
    <nav aria-label={label}>
      <h2 className={heading}>{label}</h2>
      <ul>
        {items.map(([name, href]) => (
          <li key={href}>
            <Link href={href} className={link}>
              <span className={sweep}>{name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** The ink band at the end of every public page (#95). Networks come from Datos del sitio; one with no link is hidden. */
export async function SiteFooter() {
  const socialLinks = await readSocialLinks()

  return (
    <footer className="bg-ink text-paper">
      {/* Desktop: logo column (line on top, copyright at the bottom), then the link columns. Phone: one column in DOM order. */}
      <div className="page grid gap-14 pt-16 pb-14 min-[900px]:min-h-[460px] min-[900px]:grid-cols-[minmax(0,1.6fr)_minmax(0,2fr)_minmax(0,1fr)] min-[900px]:grid-rows-[auto_1fr] min-[900px]:gap-x-10 min-[900px]:gap-y-0">
        <div className="flex flex-col items-start gap-7 min-[900px]:col-start-1 min-[900px]:row-start-1">
          <Link href="/" aria-label="BOTICA, portada">
            <Logo className="bg-paper text-ink" />
          </Link>
          <p className="max-w-[30ch] text-footer leading-[1.45] text-on-ink">
            Noticias, entrevistas y lecturas largas desde Santiago del Estero.{' '}
            <mark className="bg-marker px-[.12em] text-ink box-decoration-clone">
              Sin pedir permiso.
            </mark>
          </p>
        </div>

        <div
          className={`grid grid-cols-2 gap-x-7 gap-y-6 min-[900px]:col-start-2 min-[900px]:row-span-2 min-[900px]:row-start-1 ${column}`}
        >
          <Links label="La redacción" items={newsroom} />
          <div className="min-[900px]:border-l min-[900px]:border-paper/20 min-[900px]:pl-7">
            <Links label="Legal" items={legal} />
          </div>
        </div>

        <div
          className={`min-[900px]:col-start-3 min-[900px]:row-span-2 min-[900px]:row-start-1 ${column}`}
        >
          <h2 className={heading}>Redes</h2>
          <ul>
            {socialLinks.map(({ network, url }) => (
              <li key={network}>
                <a href={url} className={link}>
                  <HugeiconsIcon icon={networks[network].icon} size={20} aria-hidden />
                  <span className={sweep}>{networks[network].name}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-2 self-end pt-3.5 text-source text-on-ink-dim min-[900px]:col-start-1 min-[900px]:row-start-2">
          <p>© 2026 BOTICA, todos los derechos reservados.</p>
          {/* shortcut: fixed text, no link; the credit's final text and link come later (#95). */}
          <p>
            Sitio hecho por <span className="font-semibold text-paper">Franco</span>
          </p>
        </div>
      </div>
    </footer>
  )
}
