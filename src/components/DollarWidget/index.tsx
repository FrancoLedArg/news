import { WidgetCard, WidgetSource } from '@/components/WidgetCard'
import { lastGoodReadings } from '@/utils/db/widgetChecks'
import { dolarApiSite, dollarToShow } from '@/utils/readings'
import { widgetNames } from '@/utils/blockInput'

const cell = 'border-b border-rule py-2.5'

/** The dollar widget, design B (#93): a compra/venta table for Oficial and Blue, prices in the headline font. */
export async function DollarWidget() {
  // shortcut: judged when the cached page is built, up to 30 minutes late (ADR 0013); see WeatherWidget.
  const dollar = dollarToShow((await lastGoodReadings()).dollar, new Date())
  return (
    <WidgetCard title={widgetNames.dollar}>
      <p className="mb-2 text-meta text-muted">
        {dollar ? dollar.when : 'Cotización del dólar no disponible por el momento.'}
      </p>
      {dollar && (
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <td />
              <th scope="col" className="label pb-1.5 text-right text-muted">
                Compra
              </th>
              <th scope="col" className="label pb-1.5 text-right text-muted">
                Venta
              </th>
            </tr>
          </thead>
          <tbody>
            {(['oficial', 'blue'] as const).map((casa) => (
              <tr key={casa}>
                <th scope="row" className={`${cell} text-left text-table font-semibold text-ink`}>
                  {casa === 'oficial' ? 'Oficial' : 'Blue'}
                </th>
                <td className={`${cell} headline text-right text-price leading-none`}>
                  {dollar[casa].buy}
                </td>
                <td className={`${cell} headline text-right text-price leading-none`}>
                  {dollar[casa].sell}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <WidgetSource>
        <a href={dolarApiSite} className="hover:underline">
          Fuente: DolarApi (DolarHoy)
        </a>
      </WidgetSource>
    </WidgetCard>
  )
}
