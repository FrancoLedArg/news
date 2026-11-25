import { describe, expect, it } from 'vitest'

import { missingForPublish as missingItems, type PostToCheck } from '@/lib/postComplete'

const complete = {
  title: 'Ganó Central Córdoba en el Madre de Ciudades',
  highlight: 'Central Córdoba',
  summary: 'El equipo ganó 2 a 1.',
  coverImage: 7,
  categories: [3],
}
const wide = 4000

const quoteBlock = (fields: Record<string, unknown>) => ({
  root: {
    type: 'root',
    children: [{ type: 'block', version: 2, fields: { blockType: 'quote', ...fields } }],
  },
})

// What the form shows for each missing item.
const missingForPublish = (post: PostToCheck, coverWidth?: number) =>
  missingItems(post, coverWidth).map((item) => item.text)

describe('missingForPublish', () => {
  it("names each item's field, so the preview can mark the places that need it", () => {
    expect(missingItems({ title: 'Solo un título' }).map((item) => item.field)).toEqual([
      'highlight',
      'summary',
      'coverImage',
      'categories',
    ])
    expect(missingItems({ ...complete, body: quoteBlock({}) }, wide)).toEqual([
      { field: 'body', text: 'Texto: cada Cita necesita la frase y quién la dijo.' },
    ])
  })

  it('is empty for a complete post', () => {
    expect(missingForPublish(complete, wide)).toEqual([])
  })

  it('names everything a post with only a title still needs', () => {
    expect(missingForPublish({ title: 'Solo un título' })).toEqual([
      'Palabra resaltada',
      'Bajada',
      'Imagen principal',
      'Categorías',
    ])
  })

  it('refuses a Palabra resaltada that is not in the title exactly as written', () => {
    expect(missingForPublish({ ...complete, highlight: 'central córdoba' }, wide)).toEqual([
      'Palabra resaltada: debe aparecer en el título tal como está escrita.',
    ])
    // Part of a word is not a word of the title.
    expect(missingForPublish({ ...complete, highlight: 'Centr' }, wide)).toHaveLength(1)
  })

  it('refuses a Palabra resaltada of more than 4 words', () => {
    expect(
      missingForPublish({ ...complete, highlight: 'Central Córdoba en el Madre' }, wide),
    ).toEqual(['Palabra resaltada: use de 1 a 4 palabras.'])
  })

  it('refuses a title over 80 and a Bajada over 200 characters, with the count', () => {
    const title = `${complete.title} ${'x'.repeat(40)}`
    expect(missingForPublish({ ...complete, title, summary: 'y'.repeat(201) }, wide)).toEqual([
      'Título: tiene 85 caracteres; el máximo es 80.',
      'Bajada: tiene 201 caracteres; el máximo es 200.',
    ])
  })

  it('refuses a cover photo under 2000 px wide', () => {
    expect(missingForPublish(complete, 1500)).toEqual([
      'Imagen principal: debe tener al menos 2000 px de ancho; esta tiene 1500 px.',
    ])
  })

  it('refuses a Cita without who said it, or without the quote', () => {
    expect(
      missingForPublish({ ...complete, body: quoteBlock({ quote: 'Ganamos' }) }, wide),
    ).toEqual(['Texto: cada Cita necesita la frase y quién la dijo.'])
    expect(
      missingForPublish(
        { ...complete, body: quoteBlock({ quote: 'Ganamos', author: 'DT' }) },
        wide,
      ),
    ).toEqual([])
  })
})
