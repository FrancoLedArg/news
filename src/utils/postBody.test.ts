import { describe, expect, it } from 'vitest'

import { completeBody, countWords, missing, photoIds, safeBody } from '@/utils/postBody'

const text = (t: string, format = 0) => ({ type: 'text', text: t, format, version: 1 })
const paragraph = (...children: object[]) => ({ type: 'paragraph', children, version: 1 })
const body = (...children: object[]) => ({ root: { type: 'root', children, version: 1 } })

const everyPart = body(
  paragraph(text('Hola '), text('negrita', 1), text('cursiva', 2), text('las dos', 3)),
  { type: 'heading', tag: 'h2', children: [text('Subtítulo')] },
  {
    type: 'list',
    listType: 'bullet',
    children: [
      {
        type: 'listitem',
        children: [
          text('uno'),
          { type: 'list', listType: 'number', children: [{ type: 'listitem', children: [] }] },
        ],
      },
    ],
  },
  paragraph({ type: 'link', url: 'https://botica.com.ar/x', children: [text('enlace')] }),
  paragraph(text('línea'), { type: 'linebreak' }, text('otra')),
  paragraph(text('a'), { type: 'tab', text: '\t', format: 0 }, text('b')),
  { type: 'photo', imageId: 4, caption: 'Epígrafe', credit: 'Foto: X' },
  { type: 'embed', url: 'https://www.youtube.com/watch?v=abc' },
  { type: 'quote', text: 'Una frase', author: 'Alguien' },
  { type: 'question', text: '¿Por qué?' },
)

const messages = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map((i) => i.message) ?? []

describe('safeBody: the check on every save', () => {
  it('takes every part the editor makes, with Lexical’s own fields', () => {
    expect(safeBody.safeParse(everyPart).success).toBe(true)
  })

  it('takes empty cards while writing', () => {
    const drafty = body({ type: 'quote', text: '', author: '' }, { type: 'embed', url: '' })
    expect(safeBody.safeParse(drafty).success).toBe(true)
  })

  it.each([
    ['an unknown node', body({ type: 'table', children: [] })],
    ['a heading other than Subtítulo', body({ type: 'heading', tag: 'h1', children: [] })],
    ['a format other than bold and italic', body(paragraph(text('tachado', 4)))],
    [
      'a link that is not http(s)',
      body(paragraph({ type: 'link', url: 'javascript:alert(1)', children: [text('x')] })),
    ],
    ['a video link that is not http(s)', body({ type: 'embed', url: 'javascript:alert(1)' })],
    ['a photo without an image ID', body({ type: 'photo', imageId: 'x' })],
    ['a card inside a paragraph', body(paragraph({ type: 'question', text: '¿?' }))],
    ['no root', { children: [] }],
  ])('refuses %s', (_, value) => {
    expect(safeBody.safeParse(value).success).toBe(false)
  })
})

describe('completeBody: the check on Publicar', () => {
  it('passes a text whose cards are complete', () => {
    expect(completeBody.safeParse(everyPart).success).toBe(true)
  })

  it('names each empty card field with its "Falta" words', () => {
    const result = completeBody.safeParse(
      body(
        { type: 'quote', text: ' ', author: '' },
        { type: 'question', text: '' },
        { type: 'embed', url: 'https://vimeo.com/1' },
      ),
    )
    expect(messages(result)).toEqual([
      missing.quoteText,
      missing.quoteAuthor,
      missing.question,
      missing.embed,
    ])
  })

  it('never asks for a photo’s Epígrafe or Crédito', () => {
    expect(completeBody.safeParse(body({ type: 'photo', imageId: 1 })).success).toBe(true)
  })
})

describe('countWords and photoIds', () => {
  it('counts the text and the Cita and Pregunta words, not captions', () => {
    // Hola negrita cursiva las dos (5) + Subtítulo (1) + uno (1) + enlace (1) + línea otra (2)
    // + a b (2) + Una frase Alguien (3) + ¿Por qué? (2)
    expect(countWords(everyPart)).toBe(17)
  })

  it('gives 0 words and no photos for an empty or broken text', () => {
    for (const value of [null, undefined, {}, 'x', { root: null }]) {
      expect(countWords(value)).toBe(0)
      expect(photoIds(value)).toEqual([])
    }
  })

  it('lists each photo once, at any depth', () => {
    const photos = body(
      { type: 'photo', imageId: 4 },
      { type: 'photo', imageId: 9 },
      { type: 'photo', imageId: 4 },
    )
    expect(photoIds(photos)).toEqual([4, 9])
  })
})
