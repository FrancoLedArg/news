import { dolarApiSite } from '@/utils/readings'

// React Bits Pro card-10 ("Balance card with recent activity"), cut down to one square slot of the side column: the
// balance header names the dollar and the price's time, the activity rows become a compra/venta table. The buttons
// and icons are gone, so it needs no client code.

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

const text1 = 'text-neutral-900 dark:text-neutral-100'
const text3 = 'text-neutral-900/66 dark:text-neutral-100/66'
const rowsRuled = 'divide-y divide-neutral-900/8 dark:divide-neutral-100/8'
const typeLabel = 'text-[14px]/[16px] font-[450]'
const typeBody = 'text-[14px]/[20px] font-normal'
const typeCaption = 'text-[12px]/[16px] font-normal tabular-nums'
const statLabel = 'text-[14px]/[16px] font-[450] text-neutral-900/80 dark:text-neutral-100/80'
const panel =
  'relative flex min-w-0 flex-col overflow-hidden rounded-[var(--rb-r-lg,10px)] border border-neutral-900/10 dark:border-neutral-100/14 bg-neutral-50 text-neutral-900 dark:text-neutral-100 dark:bg-neutral-900'
const panelBody =
  'mx-1 mb-1 flex min-w-0 flex-col overflow-hidden rounded-[var(--rb-r-sm,6px)] border border-neutral-900/8 bg-white [&:has(+*)]:mb-0 dark:border-neutral-100/8 dark:bg-neutral-950'

type Price = { buy: string; sell: string }
type Props = {
  id: string
  /** Already formatted; null when the last reading is too old or missing. */
  dollar: { oficial: Price; blue: Price; when: string } | null
}

export default function Card10({ id, dollar }: Props) {
  return (
    <li className={cx(panel, 'aspect-square')}>
      <section aria-labelledby={id} className={cx(panelBody, rowsRuled, 'mt-1 flex-1')}>
        <div className="p-4">
          <h2 id={id} className={statLabel}>
            Dólar
          </h2>
          <p className={cx(typeCaption, text3, 'mt-1')}>
            {dollar ? dollar.when : 'Cotización del dólar no disponible por el momento.'}
          </p>
        </div>

        <div className="flex-1 px-4 py-1">
          {dollar && (
            <table className="w-full">
              <thead>
                <tr className={cx(typeCaption, text3)}>
                  <td />
                  <th scope="col" className="py-2 text-right font-normal">
                    Compra
                  </th>
                  <th scope="col" className="py-2 text-right font-normal">
                    Venta
                  </th>
                </tr>
              </thead>
              <tbody className={rowsRuled}>
                {(['oficial', 'blue'] as const).map((casa) => (
                  <tr key={casa}>
                    <th scope="row" className={cx(typeLabel, text1, 'py-3 text-left')}>
                      {casa === 'oficial' ? 'Oficial' : 'Blue'}
                    </th>
                    <td className={cx(typeBody, text1, 'py-3 text-right tabular-nums')}>
                      {dollar[casa].buy}
                    </td>
                    <td className={cx(typeBody, text1, 'py-3 text-right tabular-nums')}>
                      {dollar[casa].sell}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <p className={cx(typeCaption, text3, 'px-4 py-2')}>
          <a href={dolarApiSite} className="underline underline-offset-2">
            Fuente: DolarApi (DolarHoy)
          </a>
        </p>
      </section>
    </li>
  )
}
