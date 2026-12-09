import { describe, expect, it } from 'vitest'

import { missingToPublish } from '@/utils/postMissing'

const complete = {
  categoryIds: [3],
  title: 'Título',
  summary: 'Bajada',
  coverImageId: 7,
  coverCaption: '',
  photoCredit: '',
  credits: '',
  body: null,
}

const quote = (text: string) => ({
  root: { type: 'root', children: [{ type: 'quote', text, author: 'Ana' }] },
})

describe('the "Falta" box', () => {
  it('lists what publishing needs, in the order of the form', () => {
    expect(
      missingToPublish({ categoryIds: [], title: '', summary: '', coverImageId: null, body: null }),
    ).toEqual([
      { field: 'categoryIds', label: 'Categorías' },
      { field: 'title', label: 'Título' },
      { field: 'summary', label: 'Bajada' },
      { field: 'coverImageId', label: 'Foto de portada' },
    ])
    expect(missingToPublish({ ...complete, summary: ' ', coverImageId: null })).toEqual([
      { field: 'summary', label: 'Bajada' },
      { field: 'coverImageId', label: 'Foto de portada' },
    ])
  })

  it('asks for the text when one of its cards lacks what the site needs; no text is fine', () => {
    expect(missingToPublish({ ...complete, body: quote('') })).toEqual([
      { field: 'body', label: 'Texto' },
    ])
    expect(missingToPublish({ ...complete, body: quote('Hola') })).toEqual([])
  })

  it('is empty for a complete post: Epígrafe, Crédito de la foto and Créditos de la nota are optional', () => {
    expect(missingToPublish(complete)).toEqual([])
  })
})
