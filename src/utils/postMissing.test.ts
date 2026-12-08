import { describe, expect, it } from 'vitest'

import { missingToPublish } from '@/utils/postMissing'

const complete = {
  categories: [3],
  title: 'Título',
  summary: 'Bajada',
  coverImage: 7,
  coverCaption: '',
  photoCredit: '',
  credits: '',
}

describe('the "Falta" box', () => {
  it('lists what publishing needs, in the order of the form', () => {
    expect(
      missingToPublish({ categories: [], title: '', summary: null, coverImage: null }),
    ).toEqual([
      { path: 'categories', label: 'Categorías' },
      { path: 'title', label: 'Título' },
      { path: 'summary', label: 'Bajada' },
      { path: 'coverImage', label: 'Imagen principal' },
    ])
    expect(missingToPublish({ ...complete, summary: '', coverImage: undefined })).toEqual([
      { path: 'summary', label: 'Bajada' },
      { path: 'coverImage', label: 'Imagen principal' },
    ])
  })

  it('is empty for a complete post: Epígrafe, Crédito de la foto and Créditos de la nota are optional', () => {
    expect(missingToPublish(complete)).toEqual([])
  })
})
