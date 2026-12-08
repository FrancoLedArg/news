import { describe, expect, it } from 'vitest'

import { pageCount, pageNumbers } from './paging'

describe('pageCount', () => {
  it('counts pages of 12 posts, with at least one page', () => {
    expect(pageCount(0)).toBe(1)
    expect(pageCount(1)).toBe(1)
    expect(pageCount(12)).toBe(1)
    expect(pageCount(13)).toBe(2)
    expect(pageCount(214)).toBe(18)
  })
})

describe('pageNumbers', () => {
  it('shows the first, the last and the pages around the current one, with gaps between', () => {
    expect(pageNumbers(1, 18)).toEqual([1, 2, 3, '…', 18])
    expect(pageNumbers(2, 18)).toEqual([1, 2, 3, '…', 18])
    expect(pageNumbers(9, 18)).toEqual([1, '…', 8, 9, 10, '…', 18])
    expect(pageNumbers(18, 18)).toEqual([1, '…', 16, 17, 18])
  })

  it('shows a page instead of a gap that would hide only that page', () => {
    expect(pageNumbers(4, 18)).toEqual([1, 2, 3, 4, 5, '…', 18])
    expect(pageNumbers(1, 4)).toEqual([1, 2, 3, 4])
  })

  it('shows every page when there are few', () => {
    expect(pageNumbers(1, 2)).toEqual([1, 2])
    expect(pageNumbers(3, 3)).toEqual([1, 2, 3])
  })
})
