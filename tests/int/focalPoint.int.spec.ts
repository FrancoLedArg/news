import { describe, expect, it } from 'vitest'

import { cropPosition, dragFocal } from '@/lib/focalPoint'

// A 4:3 photo cut to 16:9 can slide a quarter of its height: the punto focal only moves the cut between 37.5% and
// 62.5% (the #109 prototype's numbers).
const photo = { width: 4000, height: 3000 }
// The 16:9 box at 360 px wide.
const box = { width: 360, height: 202.5 }

describe('the main photo 16:9 crop', () => {
  it('draws the cut Payload makes around the punto focal', () => {
    expect(cropPosition(photo, { x: 50, y: 50 })).toEqual({ x: 50, y: 50 })
    expect(cropPosition(photo, { x: 50, y: 37.5 })).toEqual({ x: 50, y: 0 })
    expect(cropPosition(photo, { x: 50, y: 62.5 })).toEqual({ x: 50, y: 100 })
    // Past the edge the cut stops at the edge, as Payload's does.
    expect(cropPosition(photo, { x: 50, y: 10 })).toEqual({ x: 50, y: 0 })
  })

  it('moves the punto focal with the photo when dragged up or down', () => {
    // The photo is a third taller than the box: 67.5 px of travel, from the top (37.5) to the bottom (62.5),
    // in whole percents as Payload stores them.
    expect(dragFocal(photo, box, { x: 50, y: 50 }, { x: 0, y: 33.75 })).toEqual({ x: 50, y: 38 })
    expect(dragFocal(photo, box, { x: 50, y: 50 }, { x: 0, y: 16.875 })).toEqual({ x: 50, y: 44 })
    expect(dragFocal(photo, box, { x: 50, y: 50 }, { x: 0, y: -33.75 })).toEqual({ x: 50, y: 63 })
    // Dragging past the edge stops there; sideways does nothing on a photo with no room sideways.
    expect(dragFocal(photo, box, { x: 50, y: 50 }, { x: 80, y: 500 })).toEqual({ x: 50, y: 38 })
  })

  it('slides sideways on a photo wider than 16:9', () => {
    const wide = { width: 3000, height: 1000 }
    expect(cropPosition(wide, { x: 50, y: 50 })).toEqual({ x: 50, y: 50 })
    // 3:1 in a 16:9 box is 1.6875 box widths wide; dragged right to the edge, the cut starts at its left side.
    expect(dragFocal(wide, box, { x: 50, y: 50 }, { x: 1000, y: 0 })).toEqual({ x: 30, y: 50 })
  })
})
