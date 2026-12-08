import { beforeEach, describe, expect, it } from 'vitest'

import { addCategory, categoriesAZ, categoryByOldSlug, categoryBySlug } from '@/utils/db/categories'

import { emptyDatabase } from '../../../tests/helpers/db'

describe('Categories', () => {
  beforeEach(emptyDatabase)

  it('lists every category by name, A to Z, empty ones too', async () => {
    for (const name of ['Política', 'Deportes', 'Cultura']) await addCategory({ name })
    expect((await categoriesAZ()).map((c) => c.name)).toEqual(['Cultura', 'Deportes', 'Política'])
  })

  it('finds a category by its address, made from the name', async () => {
    const { id } = await addCategory({ name: 'Interior Provincial', description: 'Los pueblos.' })
    expect(await categoryBySlug('interior-provincial')).toMatchObject({
      id,
      name: 'Interior Provincial',
      description: 'Los pueblos.',
    })
    expect(await categoryBySlug('otra')).toBeUndefined()
  })

  it('finds nothing at an address no category ever had', async () => {
    // shortcut: renames come in #179, which also tests an old address leading to the new one.
    await addCategory({ name: 'Deportes' })
    expect(await categoryByOldSlug('deportes')).toBeUndefined()
  })
})
