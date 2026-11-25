import { describe, expect, it } from 'vitest'

import { layOutBody, type BodyNode } from '@/lib/postBody'

import { block, heading, paragraph, richText } from '../helpers/richText'

const paragraphs = (n: number) => Array.from({ length: n }, (_, i) => paragraph(`Párrafo ${i + 1}`))
const texts = (nodes: BodyNode[]) => nodes.map((n) => n.children?.[0]?.text ?? n.fields?.question)

describe('layOutBody: where the banner goes in a post', () => {
  it('after the 3rd paragraph when there is no subheading or Pregunta before it', () => {
    const { intro, rest } = layOutBody(richText(...paragraphs(6)))
    expect(texts(intro)).toEqual(['Párrafo 1', 'Párrafo 2', 'Párrafo 3'])
    expect(texts(rest)).toEqual(['Párrafo 4', 'Párrafo 5', 'Párrafo 6'])
  })

  it('at the end of a short post', () => {
    const { intro, rest } = layOutBody(richText(...paragraphs(2)))
    expect(intro).toHaveLength(2)
    expect(rest).toHaveLength(0)
  })

  it('before the first subheading or Pregunta when it comes first', () => {
    const subheading = layOutBody(richText(paragraph('Uno'), heading('Título'), ...paragraphs(4)))
    expect(texts(subheading.intro)).toEqual(['Uno'])
    const question = layOutBody(
      richText(
        paragraph('Uno'),
        paragraph('Dos'),
        block({ blockType: 'question', question: '¿Y?' }),
      ),
    )
    expect(texts(question.intro)).toEqual(['Uno', 'Dos'])
    expect(texts(question.rest)).toEqual(['¿Y?'])
  })

  it('ignores empty paragraphs the editor leaves behind', () => {
    const { intro, rest, last } = layOutBody(
      richText(paragraph('Uno'), paragraph(''), paragraph('Dos'), paragraph('')),
    )
    expect(texts([...intro, ...rest])).toEqual(['Uno', 'Dos'])
    expect(texts([last!])).toEqual(['Dos'])
  })
})

describe('layOutBody: marks drawn on the text', () => {
  const body = richText(
    paragraph('Intro'),
    block({ blockType: 'question', question: '¿Por qué?' }),
    paragraph('Porque sí.'),
    paragraph('Y además.'),
    block({ blockType: 'quote', quote: 'Frase', author: 'Ana' }),
  )

  it('the drop cap on the first paragraph and the closing square on the last one', () => {
    const { first, last } = layOutBody(body)
    expect(texts([first!, last!])).toEqual(['Intro', 'Y además.'])
  })

  it('the answer dash on the paragraph right after a Pregunta', () => {
    const { answers } = layOutBody(body)
    expect(texts([...answers])).toEqual(['Porque sí.'])
  })

  it('the phone ad mid-read, never between a Pregunta and its answer', () => {
    const { rest, midRead } = layOutBody(
      richText(
        paragraph('Intro'),
        heading('Título'),
        block({ blockType: 'question', question: '¿Por qué?' }),
        paragraph('Porque sí.'),
        paragraph('Y además.'),
      ),
    )
    // The middle of the rest (2) falls right after the Pregunta, so it moves past the answer.
    expect(midRead).toBe(3)
    expect(texts(rest.slice(0, midRead))).toEqual(['Título', '¿Por qué?', 'Porque sí.'])
    expect(layOutBody(richText(...paragraphs(2))).midRead).toBeUndefined()
  })

  it('the phone ad mid-read, never between a subheading and its text', () => {
    const { rest, midRead } = layOutBody(
      richText(heading('Uno'), paragraph('a'), heading('Dos'), ...paragraphs(3)),
    )
    expect(texts(rest.slice(0, midRead))).toEqual(['Uno', 'a', 'Dos', 'Párrafo 1'])
  })
})
