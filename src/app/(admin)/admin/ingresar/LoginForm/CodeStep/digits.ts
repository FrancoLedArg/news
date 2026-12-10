/** The login code's rules for its 6 boxes: what a box's new value, Backspace or a paste do to the digits. */

export const codeLength = 6
export const emptyCode = () => Array<string>(codeLength).fill('')

/** The digits after a change, and the box to focus next. */
export type Change = { digits: string[]; focus: number }

const clear = (digits: string[], index: number) => digits.map((d, i) => (i === index ? '' : d))

const spread = (digits: string[], from: number, typed: string): Change => {
  const next = [...digits]
  let at = from
  for (const char of typed.slice(0, codeLength - from)) next[at++] = char
  return { digits: next, focus: Math.min(at, codeLength - 1) }
}

/**
 * Box `index` now holds `value`, with the caret at `caret`. A filled box that gets one more key holds two
 * characters: the new key is the one just before the caret. A longer value (a phone's autofill) spreads over the
 * next boxes; an empty one (Delete, cut) clears the box.
 */
export function typeInBox(
  digits: string[],
  index: number,
  value: string,
  caret: number | null,
): Change {
  if (!value) return { digits: clear(digits, index), focus: index }
  const key = value.length === 2 && digits[index] ? (value[(caret ?? 2) - 1] ?? '') : value
  const typed = key.replace(/\D/g, '')
  return typed ? spread(digits, index, typed) : { digits, focus: index }
}

/** Backspace in box `index`: clears it, or, when it is empty, the box before. */
export function backspace(digits: string[], index: number): Change {
  if (digits[index] || index === 0) return { digits: clear(digits, index), focus: index }
  return { digits: clear(digits, index - 1), focus: index - 1 }
}

/** A pasted code fills the boxes from the first; text with no digits is not a code. */
export function paste(text: string): Change | undefined {
  const typed = text.replace(/\D/g, '')
  return typed ? spread(emptyCode(), 0, typed) : undefined
}
