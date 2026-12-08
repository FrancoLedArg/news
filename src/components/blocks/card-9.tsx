import { smnSite } from '@/utils/readings'

// React Bits Pro card-9 ("Profile card with stats"), cut down to one square slot of the side column: the header
// holds the weather, the stat row today's high and low. The avatar, tags, buttons and icons are gone, so it needs no
// client code.

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

const text1 = 'text-neutral-900 dark:text-neutral-100'
const text2 = 'text-neutral-900/80 dark:text-neutral-100/80'
const text3 = 'text-neutral-900/66 dark:text-neutral-100/66'
const ruleEnd = 'border-r border-neutral-900/8 dark:border-neutral-100/8'
const rowsRuled = 'divide-y divide-neutral-900/8 dark:divide-neutral-100/8'
const typeHeadingXs = 'text-[16px]/[20px] font-[450] tracking-[-0.015em]'
const typeBodySm = 'text-[13px]/[18px] font-normal'
const typeCaption = 'text-[12px]/[16px] font-normal tabular-nums'
const panel =
  'relative flex min-w-0 flex-col overflow-hidden rounded-[var(--rb-r-lg,10px)] border border-neutral-900/10 dark:border-neutral-100/14 bg-neutral-50 text-neutral-900 dark:text-neutral-100 dark:bg-neutral-900'
const panelBody =
  'mx-1 mb-1 flex min-w-0 flex-col overflow-hidden rounded-[var(--rb-r-sm,6px)] border border-neutral-900/8 bg-white [&:has(+*)]:mb-0 dark:border-neutral-100/8 dark:bg-neutral-950'

type Props = {
  id: string
  /** Already formatted; null when the last reading is too old or missing. */
  weather: { temperature: string; sky: string; high: string | null; low: string | null } | null
}

export default function Card9({ id, weather }: Props) {
  const stats = weather?.high && [
    { label: 'Máx.', value: weather.high },
    { label: 'Mín.', value: weather.low },
  ]
  return (
    <li className={cx(panel, 'aspect-square')}>
      <section aria-labelledby={id} className={cx(panelBody, rowsRuled, 'mt-1 flex-1')}>
        <div className="flex-1 p-4">
          <h2 id={id} className={cx(typeHeadingXs, text1)}>
            <span className={cx(typeCaption, text3, 'block uppercase tracking-wide')}>Clima</span>
            Santiago del Estero
          </h2>
          {weather ? (
            <>
              <p className={cx(text1, 'mt-3 text-[40px]/[44px] font-[450] tabular-nums')}>
                {weather.temperature}
              </p>
              <p className={cx(typeBodySm, text2, 'mt-1')}>{weather.sky}</p>
            </>
          ) : (
            <p className={cx(typeBodySm, text2, 'mt-3')}>Clima no disponible por el momento.</p>
          )}
        </div>

        {stats && (
          <dl className="grid grid-cols-2">
            {stats.map((stat, i) => (
              <div key={stat.label} className={cx(i === 0 && ruleEnd, 'px-3 py-3 text-center')}>
                <dt className={cx(typeCaption, text3)}>{stat.label}</dt>
                <dd className={cx(typeHeadingXs, text1, 'mt-0.5 tabular-nums')}>{stat.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <p className={cx(typeCaption, text3, 'px-4 py-2')}>
          <a href={smnSite} className="underline underline-offset-2">
            Fuente: SMN
          </a>
        </p>
      </section>
    </li>
  )
}
