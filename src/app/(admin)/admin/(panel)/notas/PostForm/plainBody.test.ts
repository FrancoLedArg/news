import { describe, expect, it } from 'vitest'

import { safeBody } from '@/utils/postBody'

import { bodyToText, textToBody } from './plainBody'

describe('the plain text box (until the editor, #178)', () => {
  it('writes each block of lines as a paragraph, single line breaks kept, as Lexical saves them', () => {
    const body = textToBody('Primera línea\nsigue.\n\n\nSegundo párrafo.\n')
    expect(safeBody.parse(body)).toEqual(body)
    expect(body?.root.children).toMatchObject([
      {
        type: 'paragraph',
        children: [
          { type: 'text', text: 'Primera línea', format: 0 },
          { type: 'linebreak' },
          { type: 'text', text: 'sigue.', format: 0 },
        ],
      },
      { type: 'paragraph', children: [{ type: 'text', text: 'Segundo párrafo.' }] },
    ])
  })

  it('saves no text for an empty box', () => {
    expect(textToBody('  \n\n ')).toBeNull()
  })

  it('reads a saved text back into the box, paragraph by paragraph', () => {
    expect(bodyToText(textToBody('Uno\ndos\n\nTres'))).toBe('Uno\ndos\n\nTres')
    expect(bodyToText(null)).toBe('')
  })
})
