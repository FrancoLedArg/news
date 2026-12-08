import { describe, expect, it } from 'vitest'

import { placePosts } from './placePosts'

const posts = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

describe('placePosts', () => {
  it('puts 12 posts on page 1 in steps of 1, 2, 3 and 6', () => {
    expect(placePosts(posts(12), 1)).toEqual({
      first: 1,
      halves: [2, 3],
      thirds: [4, 5, 6],
      rows: [7, 8, 9, 10, 11, 12],
    })
  })

  it('keeps full steps and turns the posts that don’t fill one into rows', () => {
    expect(placePosts(posts(7), 1)).toEqual({
      first: 1,
      halves: [2, 3],
      thirds: [4, 5, 6],
      rows: [7],
    })
    expect(placePosts(posts(5), 1)).toEqual({ first: 1, halves: [2, 3], thirds: [], rows: [4, 5] })
    expect(placePosts(posts(3), 1)).toEqual({ first: 1, halves: [2, 3], thirds: [], rows: [] })
    expect(placePosts(posts(2), 1)).toEqual({ first: 1, halves: [], thirds: [], rows: [2] })
  })

  it('shows a single post as the first post, and nothing with no posts', () => {
    expect(placePosts(posts(1), 1)).toEqual({ first: 1, halves: [], thirds: [], rows: [] })
    expect(placePosts([], 1)).toEqual({ first: undefined, halves: [], thirds: [], rows: [] })
  })

  it('skips the steps from page 2 on: every post is a row', () => {
    expect(placePosts(posts(12), 2)).toEqual({
      first: undefined,
      halves: [],
      thirds: [],
      rows: posts(12),
    })
  })
})
