type Size = { width: number; height: number }
type Point = { x: number; y: number }

// How many 16:9 boxes wide and tall the photo is once it covers the box.
function cover({ width, height }: Size) {
  const aspect = width / height / (16 / 9)
  return { x: Math.max(aspect, 1), y: Math.max(1 / aspect, 1) }
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const oneDecimal = (n: number) => Math.round(n * 10) / 10

// Payload's crop (createImageSizes): the cut is centred on the punto focal, and stops at the photo's edges.
const start = (focal: number, scale: number) => clamp((focal / 100) * scale - 0.5, 0, scale - 1)

/** The CSS background-position (%) that draws a photo's 16:9 cut as Payload makes it, around its punto focal. */
export function cropPosition(photo: Size, focal: Point): Point {
  const scale = cover(photo)
  const axis = (f: number, s: number) => (s === 1 ? 50 : oneDecimal((start(f, s) / (s - 1)) * 100))
  return { x: axis(focal.x, scale.x), y: axis(focal.y, scale.y) }
}

/** The punto focal after dragging the photo by `moved` px inside its 16:9 box: the photo follows the pointer. */
export function dragFocal(photo: Size, box: Size, focal: Point, moved: Point): Point {
  const scale = cover(photo)
  const axis = (f: number, s: number, px: number, boxPx: number) =>
    s === 1 ? f : Math.round(((clamp(start(f, s) - px / boxPx, 0, s - 1) + 0.5) / s) * 100)
  return {
    x: axis(focal.x, scale.x, moved.x, box.width),
    y: axis(focal.y, scale.y, moved.y, box.height),
  }
}
