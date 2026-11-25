// The weather and dollar widgets' shared look (card-9, card-10): an ink rule on top instead of the ad frame.

export const widgetShell = 'border-t-[6px] border-ink pt-3 text-ink'
export const widgetTitle = 'rotulo text-[12px]'
export const widgetSource =
  'text-[12px] text-ink/70 underline decoration-ink/40 underline-offset-2 hover:decoration-hot'

/**
 * A widget with no reading shrinks to one line in its place. It doesn't say since when: a missing reading carries no
 * time. No source credit either, since nothing from the source is shown.
 */
export function Unavailable({ id, name }: { id: string; name: string }) {
  return (
    <li className={widgetShell}>
      <section aria-labelledby={id}>
        <h2 id={id} className="font-sans text-[14px] text-ink/75">
          <span className={`${widgetTitle} text-ink`}>{name}</span> no disponible por el momento.
        </h2>
      </section>
    </li>
  )
}
