import type { SkyKind } from '../skyKind'

// Our own drawings, one per kind of sky SMN reports (#93, design C): ink lines, the highlighter for sun and lightning.
const line = 'fill-none stroke-ink stroke-3 [stroke-linecap:round] [stroke-linejoin:round]'
const shape = 'stroke-ink stroke-3 [stroke-linejoin:round]'

function Sun({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} className={`fill-marker ${shape}`} />
      <g className={line}>
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <line
            key={angle}
            x1={x}
            y1={y - r * 1.55}
            x2={x}
            y2={y - r * 2.15}
            transform={`rotate(${angle} ${x} ${y})`}
          />
        ))}
      </g>
    </>
  )
}

function Cloud({
  dx = 0,
  dy = 0,
  fill = 'fill-paper',
}: {
  dx?: number
  dy?: number
  fill?: string
}) {
  return (
    <path
      d="M20 46H46A9 9 0 0 0 46 28A13 13 0 0 0 21 25A10.5 10.5 0 0 0 20 46Z"
      transform={`translate(${dx} ${dy})`}
      className={`${fill} ${shape}`}
    />
  )
}

const drawings: Record<SkyKind, React.ReactNode> = {
  clear: <Sun x={32} y={32} r={12} />,
  someClouds: (
    <>
      <Sun x={23} y={22} r={9} />
      <Cloud dx={4} dy={8} />
    </>
  ),
  cloudy: <Cloud dy={4} />,
  overcast: (
    <>
      <Cloud dx={7} dy={-4} fill="fill-rule" />
      <Cloud dx={-3} dy={8} />
    </>
  ),
  rain: (
    <>
      <Cloud dy={-8} />
      <path d="M23 46l-3 9M33 46l-3 9M43 46l-3 9" className={line} />
    </>
  ),
  storm: (
    <>
      <Cloud dy={-8} />
      <path d="M34 36L25 50H32L28 61L41 45H34L38 36Z" className={`fill-marker ${shape}`} />
    </>
  ),
  snow: (
    <>
      <Cloud dy={-8} />
      <path d="M22 48v6M19 51h6M32 52v6M29 55h6M42 48v6M39 51h6" className={line} />
    </>
  ),
  fog: (
    <>
      <Cloud dy={-9} />
      <path d="M10 45H54M14 52H50M18 59H46" className={line} />
    </>
  ),
  dust: (
    <path
      d="M8 24H40A7 7 0 1 0 33 17M8 36H50A6 6 0 1 1 44 42M8 48H32M40 48H44M50 48H54M14 58H38"
      className={line}
    />
  ),
}

/** The sky drawing beside the temperature. Decorative: the widget prints the sky's words too. */
export function SkyDrawing({ kind }: { kind: SkyKind }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className="size-16 shrink-0" data-sky={kind}>
      {drawings[kind]}
    </svg>
  )
}
