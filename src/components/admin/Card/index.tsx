import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { ArrowRight02Icon } from '@hugeicons/core-free-icons'
import type { ReactNode } from 'react'

import { AdminLink } from '@/components/admin/AdminLink'

// Padding and gaps from the #104 and #112 boards; the phone size is the same for all.
const sizes = {
  main: 'gap-6 px-6 pt-[22px] pb-6',
  side: 'gap-4 px-5 pt-[18px] pb-5',
  stats: 'gap-[18px] px-[22px] pt-5 pb-[22px]',
}

/**
 * A look-A box with its title (#104, #112): an optional icon, an optional "Ver →" link on the right, and a red
 * border when something needs a look. The box is a region named by its title.
 */
export function Card({
  title,
  icon,
  more,
  alert = false,
  size = 'stats',
  heading: Heading = 'h3',
  className = '',
  children,
}: {
  title: string
  icon?: IconSvgElement
  more?: { href: string; label: string }
  alert?: boolean
  size?: keyof typeof sizes
  heading?: 'h2' | 'h3'
  className?: string
  children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className={`grid min-w-0 content-start rounded-[12px] border bg-canvas max-lg:gap-5 max-lg:px-4 max-lg:pt-[18px] max-lg:pb-5 ${sizes[size]} ${alert ? 'border-hot-line' : 'border-line'} ${className}`}
    >
      <div className="flex items-center justify-between gap-2.5">
        <Heading className="inline-flex items-center gap-2 text-[14px] font-semibold">
          {icon && (
            <HugeiconsIcon
              icon={icon}
              size={16}
              strokeWidth={1.8}
              aria-hidden="true"
              className="text-muted"
            />
          )}
          {title}
        </Heading>
        {more && <MoreLink {...more} />}
      </div>
      {children}
    </section>
  )
}

/** "Ver →": a quiet link to the screen behind a box. */
export function MoreLink({ href, label }: { href: string; label: string }) {
  return (
    <AdminLink
      href={href}
      className="inline-flex items-center gap-1 text-[13px] whitespace-nowrap text-muted hover:text-fg"
    >
      {label}
      <HugeiconsIcon icon={ArrowRight02Icon} size={14} strokeWidth={1.8} aria-hidden="true" />
    </AdminLink>
  )
}
