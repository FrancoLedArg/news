import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { categoryIds, categoryUsage } from '@/lib/categoryUsage'
import { testImageFile } from '../helpers/testImage'

let payload: Payload
let imageId: number
const name = 'Categoría Ñandú int'

const draftPost = (title: string, categories: number[]) =>
  payload.create({
    collection: 'posts',
    data: { title: `${name} ${title}`, categories },
    draft: true,
  })

const publish = (id: number, categories: number[]) =>
  payload.update({
    collection: 'posts',
    id,
    data: { summary: 'Bajada', coverImage: imageId, categories, _status: 'published' },
  })

describe('Categories', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await payload.delete({ collection: 'posts', where: { title: { like: name } }, trash: true })
    await payload.delete({ collection: 'categories', where: { name: { like: name } } })
    await payload.delete({ collection: 'images', where: { alt: { equals: name } } })
    imageId = (
      await payload.create({
        collection: 'images',
        data: { alt: name },
        file: await testImageFile({ width: 300, height: 200 }),
      })
    ).id
  })

  afterAll(async () => {
    await payload.delete({ collection: 'posts', where: { title: { like: name } }, trash: true })
    await payload.delete({ collection: 'categories', where: { name: { like: name } } })
    await payload.delete({ collection: 'images', where: { alt: { equals: name } } })
  })

  it('makes the slug from the name and updates it when the name changes', async () => {
    const category = await payload.create({ collection: 'categories', data: { name } })
    expect(category.slug).toBe('categoria-nandu-int')

    const renamed = await payload.update({
      collection: 'categories',
      id: category.id,
      data: { name },
    })
    expect(renamed.slug).toBe('categoria-nandu-int')

    const other = await payload.update({
      collection: 'categories',
      id: category.id,
      data: { name: name + ' bis' },
    })
    expect(other.slug).toBe('categoria-nandu-int-bis')
    await payload.update({ collection: 'categories', id: category.id, data: { name } })
  })

  it('keeps old addresses after a rename, drops one renamed back to, and gives one up to a new owner', async () => {
    const category = await payload.create({ collection: 'categories', data: { name: `${name} A` } })
    expect(category.oldSlugs ?? []).toEqual([])

    const b = await payload.update({
      collection: 'categories',
      id: category.id,
      data: { name: `${name} B` },
    })
    const c = await payload.update({
      collection: 'categories',
      id: category.id,
      data: { name: `${name} C` },
    })
    expect(c.oldSlugs).toEqual(['categoria-nandu-int-a', 'categoria-nandu-int-b'])
    expect(b.slug).toBe('categoria-nandu-int-b')

    const back = await payload.update({
      collection: 'categories',
      id: category.id,
      data: { name: `${name} A` },
    })
    expect(back.oldSlugs).toEqual(['categoria-nandu-int-b', 'categoria-nandu-int-c'])

    const newOwner = await payload.create({ collection: 'categories', data: { name: `${name} B` } })
    expect(newOwner.slug).toBe('categoria-nandu-int-b')
    const after = await payload.findByID({ collection: 'categories', id: category.id })
    expect(after.oldSlugs).toEqual(['categoria-nandu-int-c'])
  })

  it('refuses a second category whose name makes the same address, with a clear message', async () => {
    const first = await payload.create({
      collection: 'categories',
      data: { name: `${name} Política` },
    })
    const clash = 'Ya hay una categoría con ese nombre o uno casi igual. Elija otro nombre.'
    await expect(
      payload.create({ collection: 'categories', data: { name: `${name} Politica` } }),
    ).rejects.toThrow(clash)

    const other = await payload.create({
      collection: 'categories',
      data: { name: `${name} Economía` },
    })
    await expect(
      payload.update({
        collection: 'categories',
        id: other.id,
        data: { name: `${name} POLITICA` },
      }),
    ).rejects.toThrow(clash)
    expect(first.slug).toBe('categoria-nandu-int-politica')
  })

  it('logs a failed cache refresh instead of failing the save or the delete', async () => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs') // as inside Next.js, where the refresh is tried; outside a request it fails
    const spy = vi.spyOn(payload.logger, 'error')
    const category = await payload.create({
      collection: 'categories',
      data: { name: `${name} cache` },
    })
    expect(spy).toHaveBeenCalledTimes(1)
    await payload.delete({ collection: 'categories', id: category.id })
    expect(spy).toHaveBeenCalledTimes(2)
    spy.mockRestore()
    vi.unstubAllEnvs()
  })

  it('refuses a plain delete while a post uses it, and deletes it once no post does', async () => {
    const category = await payload.create({
      collection: 'categories',
      data: { name: `${name} en uso` },
    })
    const post = await payload.create({
      collection: 'posts',
      data: { title: `${name} nota`, categories: [category.id] },
      draft: true,
    })

    await expect(payload.delete({ collection: 'categories', id: category.id })).rejects.toThrow(
      /Hay notas en esta categoría/,
    )

    // Once a post is published, a draft save only reaches its versions, and still counts as using it.
    const other = await payload.create({
      collection: 'categories',
      data: { name: `${name} otra` },
    })
    await publish(post.id, [other.id])
    await payload.update({
      collection: 'posts',
      id: post.id,
      data: { categories: [other.id, category.id] },
      draft: true,
    })
    await expect(payload.delete({ collection: 'categories', id: category.id })).rejects.toThrow(
      /Hay notas en esta categoría/,
    )

    await payload.delete({ collection: 'posts', id: post.id })
    await payload.delete({ collection: 'categories', id: category.id })
    expect(
      (await payload.count({ collection: 'categories', where: { id: { equals: category.id } } }))
        .totalDocs,
    ).toBe(0)
  })

  it('moves its posts to the chosen category in one go, then deletes it and refreshes the site once', async () => {
    const [futbol, deportes, policiales] = await Promise.all(
      ['Fútbol', 'Deportes', 'Policiales'].map((n) =>
        payload.create({ collection: 'categories', data: { name: `${name} ${n}` } }),
      ),
    )
    // Live in Fútbol + Policiales: Deportes takes Fútbol's place, so it stays the main one.
    const withOther = await draftPost('con otra', [futbol.id, policiales.id])
    await publish(withOther.id, [futbol.id, policiales.id])
    // Already in Deportes, with a newer draft that adds Fútbol: it only loses Fútbol.
    const already = await draftPost('ya en deportes', [policiales.id, deportes.id])
    await publish(already.id, [policiales.id, deportes.id])
    await payload.update({
      collection: 'posts',
      id: already.id,
      data: { categories: [policiales.id, futbol.id, deportes.id] },
      draft: true,
    })
    // Never published.
    const draftOnly = await draftPost('borrador', [futbol.id])

    vi.stubEnv('NEXT_RUNTIME', 'nodejs') // each refresh fails outside a request and logs once
    const spy = vi.spyOn(payload.logger, 'error')
    await payload.delete({
      collection: 'categories',
      id: futbol.id,
      context: { moveTo: deportes.id },
    })
    expect(spy).toHaveBeenCalledTimes(1)
    spy.mockRestore()
    vi.unstubAllEnvs()

    const categories = async (id: number, draft: boolean) =>
      (await payload.findByID({ collection: 'posts', id, draft, depth: 0 })).categories
    expect(await categories(withOther.id, false)).toEqual([deportes.id, policiales.id])
    expect(await categories(withOther.id, true)).toEqual([deportes.id, policiales.id])
    expect(await categories(already.id, false)).toEqual([policiales.id, deportes.id])
    expect(await categories(already.id, true)).toEqual([policiales.id, deportes.id])
    expect(await categories(draftOnly.id, true)).toEqual([deportes.id])
    // Only the categories change: the rest of each copy stays as it was.
    const draft = await payload.findByID({ collection: 'posts', id: already.id, draft: true })
    expect(draft).toMatchObject({
      title: `${name} ya en deportes`,
      summary: 'Bajada',
      _status: 'draft',
    })
    const live = await payload.findByID({ collection: 'posts', id: withOther.id, depth: 0 })
    expect(live).toMatchObject({ coverImage: imageId, _status: 'published' })
    expect(
      (
        await payload.findVersions({
          collection: 'posts',
          where: { parent: { equals: already.id } },
        })
      ).totalDocs,
    ).toBe(3)
    expect(
      (await payload.count({ collection: 'categories', where: { id: { equals: futbol.id } } }))
        .totalDocs,
    ).toBe(0)
  })

  it('moves posts in the Papelera too, so a restored post keeps a category', async () => {
    const [futbol, deportes] = await Promise.all(
      ['Fútbol papelera', 'Deportes papelera'].map((n) =>
        payload.create({ collection: 'categories', data: { name: `${name} ${n}` } }),
      ),
    )
    const published = await draftPost('publicada en papelera', [futbol.id])
    await publish(published.id, [futbol.id])
    const draftOnly = await draftPost('borrador en papelera', [futbol.id])
    for (const { id } of [published, draftOnly]) {
      await payload.update({
        collection: 'posts',
        id,
        data: { deletedAt: new Date().toISOString() }, // as the admin's Eliminar sends it
      })
    }

    await payload.delete({
      collection: 'categories',
      id: futbol.id,
      context: { moveTo: deportes.id },
    })

    for (const { id } of [published, draftOnly]) {
      for (const draft of [false, true]) {
        const post = await payload.findByID({ collection: 'posts', id, draft, trash: true })
        expect(post.deletedAt).toBeTruthy()
        expect(categoryIds(post.categories)).toEqual([deportes.id])
      }
      const restored = await payload.update({
        collection: 'posts',
        id,
        data: { deletedAt: null, _status: 'draft' },
        draft: true,
        trash: true,
        depth: 0,
      })
      expect(restored.categories).toEqual([deportes.id])
    }
  })

  it("sends the deleted category's address and old addresses to the chosen one", async () => {
    const futbol = await payload.create({
      collection: 'categories',
      data: { name: `${name} Balompié` },
    })
    await payload.update({
      collection: 'categories',
      id: futbol.id,
      data: { name: `${name} Futbol` },
    })
    const deportes = await payload.create({
      collection: 'categories',
      data: { name: `${name} Deporte` },
    })
    await payload.update({
      collection: 'categories',
      id: deportes.id,
      data: { name: `${name} Atletismo` },
    })
    await draftPost('balompié', [futbol.id])

    await payload.delete({
      collection: 'categories',
      id: futbol.id,
      context: { moveTo: deportes.id },
    })

    const after = await payload.findByID({ collection: 'categories', id: deportes.id })
    expect(after.oldSlugs).toEqual([
      'categoria-nandu-int-deporte',
      'categoria-nandu-int-futbol',
      'categoria-nandu-int-balompie',
    ])
  })

  it('refuses to move posts into the category being deleted or one that does not exist', async () => {
    const category = await payload.create({
      collection: 'categories',
      data: { name: `${name} sola` },
    })
    await draftPost('sola', [category.id])
    for (const moveTo of [category.id, 999999]) {
      await expect(
        payload.delete({ collection: 'categories', id: category.id, context: { moveTo } }),
      ).rejects.toThrow('Elija otra categoría para pasar las notas.')
    }
  })

  it('counts each post using it once, drafts included, and how many already have each other category', async () => {
    const [futbol, deportes, policiales] = await Promise.all(
      ['Fútbol cuenta', 'Deportes cuenta', 'Policiales cuenta'].map((n) =>
        payload.create({ collection: 'categories', data: { name: `${name} ${n}` } }),
      ),
    )
    const both = await draftPost('ambas', [futbol.id, deportes.id])
    await publish(both.id, [futbol.id, deportes.id])
    await draftPost('borrador', [policiales.id, futbol.id])
    const changed = await draftPost('cambiada', [policiales.id])
    await publish(changed.id, [policiales.id])
    await payload.update({
      collection: 'posts',
      id: changed.id,
      data: { categories: [futbol.id, policiales.id] },
      draft: true,
    })
    await draftPost('sin fútbol', [deportes.id])

    expect(await categoryUsage(payload, futbol.id)).toEqual({
      total: 3,
      alsoIn: { [deportes.id]: 1, [policiales.id]: 2 },
    })
    expect((await categoryUsage(payload, deportes.id)).total).toBe(2)
  })
})
