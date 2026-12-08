type Size = { width: number; height: number }

/**
 * The part of the image that stays, in its pixels (the photo window, 1B v3): the biggest box of the shape's
 * proportions, made smaller by the zoom, around `center` (0–1 across and down) but never past the image's edges.
 * Whole pixels, as the upload checks them.
 */
export function cropArea(image: Size, shape: Size, center: { x: number; y: number }, zoom: number) {
  const ratio = shape.width / shape.height
  const wider = image.width / image.height > ratio
  const w = (wider ? image.height * ratio : image.width) / zoom
  const h = w / ratio
  const width = Math.min(Math.round(w), image.width)
  const height = Math.min(Math.round(h), image.height)
  const clamp = (start: number, length: number, total: number) =>
    Math.min(Math.max(Math.round(start), 0), total - length)
  return {
    left: clamp(center.x * image.width - w / 2, width, image.width),
    top: clamp(center.y * image.height - h / 2, height, image.height),
    width,
    height,
  }
}

/**
 * Whether the part shown (the crop box, or the whole image when not cropped) must be stretched to fill the space,
 * `need` pixels wide on the site: then it may look blurry (#168). A 1% margin leaves out rounding.
 */
export function smallForSpace(shape: Size & { need: number }, shown: Size) {
  const needHeight = (shape.need * shape.height) / shape.width
  return Math.min(shape.need / shown.width, needHeight / shown.height) > 1.01
}
