import { describe, expect, it } from 'vitest'

import { backspace, paste, typeInBox } from './digits'

// Box 3 (index 2) holds a 3; the others are empty or filled as each case says.
const withThree = ['', '', '3', '', '', '']
const full = ['1', '2', '3', '4', '5', '6']

describe('typeInBox: a box’s new value', () => {
  it('a digit in an empty box fills it and moves on', () => {
    expect(typeInBox(['', '', '', '', '', ''], 0, '7', 1)).toEqual({
      digits: ['7', '', '', '', '', ''],
      focus: 1,
    })
  })

  it('typing over a filled box keeps the new key, wherever the caret was', () => {
    expect(typeInBox(withThree, 2, '73', 1).digits[2]).toBe('7')
    expect(typeInBox(withThree, 2, '37', 2).digits[2]).toBe('7')
    expect(typeInBox(withThree, 2, '33', 1).digits[2]).toBe('3')
    expect(typeInBox(withThree, 2, '7', 1).digits[2]).toBe('7')
  })

  it('a whole code in a filled first box (a phone’s autofill) fills every box in order', () => {
    expect(typeInBox(full, 0, '482913', 6)).toEqual({
      digits: ['4', '8', '2', '9', '1', '3'],
      focus: 5,
    })
  })

  it('an empty value (Delete, cut) clears the box and stays there', () => {
    expect(typeInBox(full, 2, '', 0)).toEqual({ digits: ['1', '2', '', '4', '5', '6'], focus: 2 })
  })

  it('a letter changes nothing', () => {
    expect(typeInBox(withThree, 2, 'a3', 1)).toEqual({ digits: withThree, focus: 2 })
  })

  it('digits past the last box are dropped', () => {
    expect(typeInBox(full, 4, '987', 3)).toEqual({
      digits: ['1', '2', '3', '4', '9', '8'],
      focus: 5,
    })
  })
})

describe('backspace', () => {
  it('clears a filled box and stays', () => {
    expect(backspace(full, 2)).toEqual({ digits: ['1', '2', '', '4', '5', '6'], focus: 2 })
  })

  it('in an empty box, clears the one before and moves back', () => {
    expect(backspace(['1', '2', '', '', '', ''], 2)).toEqual({
      digits: ['1', '', '', '', '', ''],
      focus: 1,
    })
  })

  it('in an empty first box, changes nothing', () => {
    expect(backspace(['', '', '', '', '', ''], 0)).toEqual({
      digits: ['', '', '', '', '', ''],
      focus: 0,
    })
  })
})

describe('paste', () => {
  it('a pasted code fills the boxes from the first, whatever box took it', () => {
    expect(paste('Código: 123 456')).toEqual({
      digits: ['1', '2', '3', '4', '5', '6'],
      focus: 5,
    })
  })

  it('a short code fills what it has and focuses the next box', () => {
    expect(paste('12')).toEqual({ digits: ['1', '2', '', '', '', ''], focus: 2 })
  })

  it('text with no digits is not a paste', () => {
    expect(paste('hola')).toBeUndefined()
  })
})
