import { asc, eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/lib/db'
import { postCategories, posts } from '@/lib/db/schema'

import {
  addCategory,
  categoriesAZ,
  categoryByOldSlug,
  categoryBySlug,
  categoriesForAdmin,
  categoryForEdit,
  deleteCategory,
  nameTaken,
  updateCategory,
} from '@/utils/db/categories'
import { addPost } from '@/utils/db/posts'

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
    await addCategory({ name: 'Deportes' })
    expect(await categoryByOldSlug('deportes')).toBeUndefined()
  })

  it('renaming moves the address and keeps every old one leading to the category', async () => {
    const { id } = await addCategory({ name: 'Policial' })
    await updateCategory(id, { name: 'Policiales', description: '' })
    await updateCategory(id, { name: 'Judiciales y policiales', description: 'Causas.' })

    expect(await categoryBySlug('judiciales-y-policiales')).toMatchObject({
      id,
      description: 'Causas.',
    })
    for (const old of ['policial', 'policiales'])
      expect(await categoryByOldSlug(old)).toMatchObject({ id, slug: 'judiciales-y-policiales' })
  })

  it('refuses a name whose address another category already has', async () => {
    const { id } = await addCategory({ name: 'Política' })
    await expect(addCategory({ name: 'politica' })).rejects.toThrow(nameTaken)
    await addCategory({ name: 'Deportes' })
    await expect(updateCategory(id, { name: 'Deportes!' })).rejects.toThrow(nameTaken)
    expect((await categoriesAZ()).map((c) => c.name)).toEqual(['Deportes', 'Política'])
  })

  it('gives an old address back to whoever takes that name again', async () => {
    const sports = await addCategory({ name: 'Fútbol' })
    await updateCategory(sports.id, { name: 'Deportes' })
    // Back to its first name: /categoria/futbol is live again, and /categoria/deportes now redirects.
    await updateCategory(sports.id, { name: 'Fútbol' })
    expect(await categoryBySlug('futbol')).toMatchObject({ id: sports.id })
    expect(await categoryByOldSlug('futbol')).toBeUndefined()
    // Another category takes the free name: its live address wins over the old one.
    const other = await addCategory({ name: 'Deportes' })
    expect(await categoryBySlug('deportes')).toMatchObject({ id: other.id })
    expect(await categoryByOldSlug('deportes')).toBeUndefined()
  })

  it('checks the fields: a name with letters, a description of 160 at most', async () => {
    await expect(addCategory({ name: '  ' })).rejects.toThrow('Falta el nombre.')
    await expect(addCategory({ name: '¡¡!!' })).rejects.toThrow(
      'El nombre necesita letras o números.',
    )
    await expect(addCategory({ name: 'Salud', description: 'a'.repeat(161) })).rejects.toThrow(
      'La descripción tiene más de 160 caracteres.',
    )
    expect(await addCategory({ name: ' Salud ', description: ' ' })).toMatchObject({
      name: 'Salud',
      description: null,
    })
  })
})

/**
 * A post's categories in order, and its draft. shortcut: read straight from the tables, as no admin read of a post
 * exists yet; switch to the post form's read when #177 adds it.
 */
async function postState(id: number) {
  const rows = await db
    .select({ category: postCategories.categoryId })
    .from(postCategories)
    .where(eq(postCategories.postId, id))
    .orderBy(asc(postCategories.position))
  const [post] = await db.select({ draft: posts.draft }).from(posts).where(eq(posts.id, id))
  return { categories: rows.map((r) => r.category), draft: post.draft }
}

describe('Deleting a category', () => {
  let futbol: number, deportes: number, policiales: number

  beforeEach(async () => {
    await emptyDatabase()
    // Fútbol was called "Fútbol local" once: both addresses must end up leading to Deportes.
    futbol = (await addCategory({ name: 'Fútbol local' })).id
    await updateCategory(futbol, { name: 'Fútbol' })
    deportes = (await addCategory({ name: 'Deportes' })).id
    policiales = (await addCategory({ name: 'Policiales' })).id
  })

  const post = (title: string, categoryIds: number[], more: object = {}) =>
    addPost({ title, summary: 'B', categoryIds, publishedAt: new Date(), ...more })

  it('without posts: deletes it, and its addresses stop working', async () => {
    const turismo = await addCategory({ name: 'Turismo' })
    await deleteCategory(turismo.id)
    expect(await categoryBySlug('turismo')).toBeUndefined()
    await deleteCategory(futbol)
    expect(await categoryByOldSlug('futbol-local')).toBeUndefined()
    expect((await categoriesAZ()).map((c) => c.name)).toEqual(['Deportes', 'Policiales'])
  })

  it('counts every post that uses it: live, drafts, the Papelera and unpublished changes', async () => {
    await post('Solo fútbol', [futbol])
    await post('Borrador', [futbol, policiales], { publishedAt: undefined })
    await post('En la Papelera', [deportes, futbol], { deletedAt: new Date() })
    await post('Cambio sin publicar', [policiales], { draft: { categoryIds: [futbol] } })
    await post('Deportes', [deportes])

    expect((await categoriesForAdmin()).map((c) => [c.name, c.posts])).toEqual([
      ['Deportes', 2],
      ['Fútbol', 4],
      ['Policiales', 2],
    ])
    expect(await categoryForEdit(futbol)).toMatchObject({
      name: 'Fútbol',
      oldSlugs: ['futbol-local'],
      posts: 4,
      // Of those 4: how many already use each other category, for "M ya están en Deportes".
      shared: { [deportes]: 1, [policiales]: 2 },
    })
    expect(await categoryForEdit(999)).toBeUndefined()
  })

  it('with posts: refused unless they move to another category', async () => {
    await post('Solo fútbol', [futbol])
    await expect(deleteCategory(futbol)).rejects.toThrow('Tiene notas')
    await expect(deleteCategory(futbol, futbol)).rejects.toThrow('Tiene notas')
    await expect(deleteCategory(futbol, 999)).rejects.toThrow('La categoría elegida ya no existe.')
    expect(await categoryBySlug('futbol')).toMatchObject({ id: futbol })
  })

  it('moves every post to the chosen one, in the same place, never twice', async () => {
    const alone = await post('Solo fútbol', [futbol])
    const mixed = await post('Fútbol y policiales', [futbol, policiales])
    const both = await post('Ya en deportes', [policiales, futbol, deportes])
    const bothFirst = await post('Deportes primero', [deportes, futbol])
    const trashed = await post('En la Papelera', [futbol], { deletedAt: new Date() })
    const draft = await post('Con cambios', [policiales], {
      draft: { title: 'Nuevo título', categoryIds: [policiales, futbol, deportes] },
    })

    await deleteCategory(futbol, deportes)

    expect((await postState(alone.id)).categories).toEqual([deportes])
    expect((await postState(mixed.id)).categories).toEqual([deportes, policiales])
    // Deportes takes Fútbol's place when Fútbol came first.
    expect((await postState(both.id)).categories).toEqual([policiales, deportes])
    expect((await postState(bothFirst.id)).categories).toEqual([deportes])
    expect((await postState(trashed.id)).categories).toEqual([deportes])
    expect(await postState(draft.id)).toEqual({
      categories: [policiales],
      draft: { title: 'Nuevo título', categoryIds: [policiales, deportes] },
    })
    const [moved] = (await categoriesForAdmin()).filter((c) => c.id === deportes)
    expect(moved.posts).toBe(6)
  })

  it('sends its address and its old addresses to the chosen category', async () => {
    await post('Solo fútbol', [futbol])
    await deleteCategory(futbol, deportes)
    expect(await categoryBySlug('futbol')).toBeUndefined()
    for (const old of ['futbol', 'futbol-local'])
      expect(await categoryByOldSlug(old)).toMatchObject({ id: deportes, slug: 'deportes' })
  })
})
