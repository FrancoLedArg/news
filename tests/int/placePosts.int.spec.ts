import { describe, expect, it } from 'vitest'

import { placePosts } from '@/lib/placePosts'

const posts = (n: number) => Array.from({ length: n }, (_, i) => i)
const sizes = (n: number) => {
  const { cover, wall, archive } = placePosts(posts(n))
  return [cover === undefined ? 0 : 1, wall.length, archive.length]
}

describe('placePosts', () => {
  it('puts the newest post on the cover and the next ones on the wall, in order', () => {
    expect(placePosts(posts(5))).toEqual({ cover: 0, wall: [1, 2, 3], archive: [4] })
  })

  it("fills the wall only in round 3's planned shapes (3, 7 or 11); the rest goes to the archive", () => {
    expect(sizes(0)).toEqual([0, 0, 0])
    expect(sizes(1)).toEqual([1, 0, 0])
    expect(sizes(2)).toEqual([1, 1, 0])
    expect(sizes(3)).toEqual([1, 2, 0])
    expect(sizes(4)).toEqual([1, 3, 0])
    expect(sizes(7)).toEqual([1, 3, 3])
    expect(sizes(8)).toEqual([1, 7, 0])
    expect(sizes(11)).toEqual([1, 7, 3])
    expect(sizes(12)).toEqual([1, 11, 0])
    expect(sizes(22)).toEqual([1, 11, 10])
  })
})
