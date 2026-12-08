import { describe, expect, it } from 'vitest'

import { cropArea, smallForSpace } from './cropArea'

const wide = { width: 16, height: 9 }

describe('cropArea', () => {
  it('starts with the biggest box of the shape, in the middle of the image', () => {
    expect(cropArea({ width: 1200, height: 800 }, wide, { x: 0.5, y: 0.5 }, 1)).toEqual({
      left: 0,
      top: 63,
      width: 1200,
      height: 675,
    })
    // A tall image in a wide banner keeps its whole width.
    expect(
      cropArea({ width: 600, height: 1000 }, { width: 970, height: 250 }, { x: 0.5, y: 0.5 }, 1),
    ).toEqual({ left: 0, top: 423, width: 600, height: 155 })
  })

  it('zooms in around the centre and never leaves the image', () => {
    expect(cropArea({ width: 1200, height: 800 }, wide, { x: 0.5, y: 0.5 }, 2)).toEqual({
      left: 300,
      top: 231,
      width: 600,
      height: 338,
    })
    expect(cropArea({ width: 1200, height: 800 }, wide, { x: 1, y: 0 }, 2)).toEqual({
      left: 600,
      top: 0,
      width: 600,
      height: 338,
    })
  })

  it('stays inside an image with odd sizes', () => {
    const box = cropArea(
      { width: 1001, height: 333 },
      { width: 1, height: 1 },
      { x: 0.77, y: 0.5 },
      1.3,
    )
    expect(box.left + box.width).toBeLessThanOrEqual(1001)
    expect(box.top + box.height).toBeLessThanOrEqual(333)
    expect(Object.values(box).every(Number.isInteger)).toBe(true)
  })
})

describe('smallForSpace', () => {
  const cover = { width: 16, height: 9, need: 800 }

  it('warns when the part that stays is narrower than the space on the site', () => {
    expect(smallForSpace(cover, { width: 790, height: 444 })).toBe(true)
    expect(smallForSpace(cover, { width: 800, height: 450 })).toBe(false)
  })

  it('without a crop, warns when the whole image would be stretched to fill the space', () => {
    // A tall 600 × 1000 photo in a 16:9 space 800 wide is shown 450 high: no stretch needed.
    expect(smallForSpace(cover, { width: 600, height: 1000 })).toBe(false)
    expect(smallForSpace(cover, { width: 600, height: 300 })).toBe(true)
  })
})
