import { dolarApiSite } from '@/lib/readings'

import { Unavailable, widgetShell, widgetSource, widgetTitle } from './widget'

// React Bits Pro card-10 ("Balance card with recent activity"), cut down to the dollar in BOTICA's widget look
// (round 3, #66): an ink rule on top, the price's time, a compra/venta table with the selling price in Archivo Black.
// Not the ad frame: a widget is not an ad. The buttons and icons are gone, so it needs no client code.

type Price = { buy: string; sell: string }
type Props = {
  id: string
  /** Already formatted; null when the last reading is too old or missing. */
  dollar: { oficial: Price; blue: Price; when: string } | null
}

export default function Card10({ id, dollar }: Props) {
  if (!dollar) return <Unavailable id={id} name="Dólar" />
  return (
    <li className={widgetShell}>
      <section aria-labelledby={id}>
        <h2 id={id} className="flex items-baseline justify-between gap-3 font-sans">
          <span className={widgetTitle}>Dólar</span>
          <span className="text-[13px] text-ink/75">{dollar.when}</span>
        </h2>
        <table className="mt-2 w-full tabular-nums">
          <thead>
            <tr className="text-[12px] text-ink/75">
              <td />
              <th scope="col" className="py-1 text-right font-normal">
                Compra
              </th>
              <th scope="col" className="py-1 text-right font-normal">
                Venta
              </th>
            </tr>
          </thead>
          <tbody>
            {(['oficial', 'blue'] as const).map((casa) => (
              <tr key={casa} className="border-t border-ink/20">
                <th scope="row" className="py-2 text-left text-[14px] font-semibold">
                  {casa === 'oficial' ? 'Oficial' : 'Blue'}
                </th>
                <td className="py-2 text-right text-[15px]">{dollar[casa].buy}</td>
                <td className="py-2 text-right font-display text-[22px] leading-none tracking-[-0.02em]">
                  {dollar[casa].sell}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-right">
          <a href={dolarApiSite} className={widgetSource}>
            Fuente: DolarApi (DolarHoy)
          </a>
        </p>
      </section>
    </li>
  )
}
