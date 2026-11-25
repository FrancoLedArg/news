import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { testImageFile } from '../helpers/testImage'

let payload: Payload
const name = 'Categoría Ñandú int'

describe('Categories', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await payload.delete({ collection: 'posts', where: { title: { like: name } } })
    await payload.delete({ collection: 'categories', where: { name: { like: name } } })
    await payload.delete({ collection: 'images', where: { alt: { equals: name } } })
  })

  afterAll(async () => {
    await payload.delete({ collection: 'posts', where: { title: { like: name } } })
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

  it('refuses to delete a category a post uses, and deletes it once no post does', async () => {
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
      /Primero pase esas notas a otra categoría/,
    )

    // Once a post is published, a draft save only reaches its versions, and still counts as using it.
    const other = await payload.create({
      collection: 'categories',
      data: { name: `${name} otra` },
    })
    const image = await payload.create({
      collection: 'images',
      data: { alt: name },
      file: await testImageFile({ width: 2000, height: 1125 }),
    })
    await payload.update({
      collection: 'posts',
      id: post.id,
      data: {
        highlight: 'nota',
        summary: 'Bajada',
        coverImage: image.id,
        categories: [other.id],
        _status: 'published',
      },
    })
    await payload.update({
      collection: 'posts',
      id: post.id,
      data: { categories: [other.id, category.id] },
      draft: true,
    })
    await expect(payload.delete({ collection: 'categories', id: category.id })).rejects.toThrow(
      /Primero pase esas notas a otra categoría/,
    )

    await payload.delete({ collection: 'posts', id: post.id })
    await payload.delete({ collection: 'categories', id: category.id })
    expect(
      (await payload.count({ collection: 'categories', where: { id: { equals: category.id } } }))
        .totalDocs,
    ).toBe(0)
  })
})
