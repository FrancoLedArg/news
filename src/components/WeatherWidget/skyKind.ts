export type SkyKind =
  'clear' | 'someClouds' | 'cloudy' | 'overcast' | 'rain' | 'storm' | 'snow' | 'fog' | 'dust'

// SMN's sky text is a cover ("Despejado" … "Cubierto"), sometimes followed by "con <something>". The something wins,
// the strongest first. An unknown text gets the plain cloud.
const kinds: [RegExp, SkyKind][] = [
  [/tormenta/i, 'storm'],
  [/nev|nieve|granizo/i, 'snow'],
  [/lluvi|llovizna|precipitaci|chaparr/i, 'rain'],
  [/niebla|neblina|bruma/i, 'fog'],
  [/polvo|humo|arena/i, 'dust'],
  [/^despejado/i, 'clear'],
  [/^(algo|parcialmente) nublado/i, 'someClouds'],
  [/^cubierto/i, 'overcast'],
]

/** Which drawing the weather widget shows beside the temperature, for one of SMN's sky texts. */
export function skyKind(sky: string): SkyKind {
  return kinds.find(([text]) => text.test(sky))?.[1] ?? 'cloudy'
}
