import { test, expect, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'
import { testImageFile } from '../helpers/testImage'

const stamp = Date.now()
const marker = `e2e menú ${stamp}`
const deportes = `Deportes ${marker}`
const politica = `Política ${marker}`
const nueva = `Nueva ${marker}`
const sinNotas = `Sin notas ${marker}`

let imageId: number
let postSlug: string
let deportesSlug: string
let politicaSlug: string

async function publishPost(title: string, categoryId: number) {
  const payload = await getPayload({ config })
  return payload.create({
    collection: 'posts',
    data: {
      title: `${title} ${marker}`,
      summary: 'Bajada',
      coverImage: imageId,
      categories: [categoryId],
      _status: 'published',
    },
  })
}

const menu = (page: Page) => page.getByRole('navigation', { name: 'Categorías' })
// Our categories in menu order; the database is shared, so others may be listed too.
const ourLinks = async (page: Page) =>
  (await menu(page).getByRole('link').allTextContents()).filter((t) => t.endsWith(marker))

test.describe('Category menu', () => {
  test.beforeAll(async () => {
    await seedTestStaff()
    const payload = await getPayload({ config })
    imageId = (
      await payload.create({
        collection: 'images',
        data: { alt: marker },
        file: await testImageFile({ width: 800, height: 450 }),
      })
    ).id
    const d = await payload.create({ collection: 'categories', data: { name: deportes } })
    const p = await payload.create({ collection: 'categories', data: { name: politica } })
    await payload.create({ collection: 'categories', data: { name: nueva } })
    deportesSlug = d.slug!
    politicaSlug = p.slug!
    postSlug = (await publishPost('Gol', d.id)).slug!
    await publishPost('Elecciones', p.id)
  })

  test.afterAll(async () => {
    const payload = await getPayload({ config })
    await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
    await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
    await payload.delete({ collection: 'images', where: { alt: { equals: marker } } })
    await cleanupTestStaff()
  })

  test('every public page shows the menu, and its links lead to Home and category pages', async ({
    page,
  }) => {
    for (const path of [
      '/',
      `/nota/${postSlug}`,
      `/categoria/${deportesSlug}`,
      '/nota/no-existe',
    ]) {
      await page.goto(path)
      await expect(menu(page).getByRole('link', { name: 'Noticias' })).toBeVisible()
      // Nueva has no posts yet and still shows (#94).
      expect(await ourLinks(page)).toEqual([deportes, politica, nueva])
    }
    await expect(page.getByRole('heading', { name: 'Nota no encontrada' })).toBeVisible()

    await menu(page).getByRole('link', { name: politica }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(politica)
    await menu(page).getByRole('link', { name: 'Noticias' }).click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Últimas notas')
  })

  test('on a phone every category in the menu is reachable without sideways scrolling', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    for (const link of await menu(page).getByRole('link').all()) await expect(link).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  })

  test('staff drag a category above another and the menu follows', async ({ page, browser }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/categories?limit=100')
    const row = (name: string) => page.getByRole('row').filter({ hasText: name })
    const handle = (name: string) => row(name).locator('.sort-row')

    const from = (await handle(politica).boundingBox())!
    const to = (await handle(deportes).boundingBox())!
    const saved = page.waitForResponse((r) => r.url().includes('/reorder') && r.ok())
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(to.x + to.width / 2, to.y + 2, { steps: 20 })
    await page.mouse.up()
    await saved

    const reader = await (await browser.newContext()).newPage()
    await reader.goto('/')
    expect(await ourLinks(reader)).toEqual([politica, deportes, nueva])
  })

  test('staff delete an empty category with a plain confirm, and one with posts by moving them first', async ({
    page,
  }) => {
    const payload = await getPayload({ config })
    await payload.create({ collection: 'categories', data: { name: sinNotas } })
    await login({ page, user: testStaff })
    const list = '/admin/collections/categories?limit=100'

    await page.goto(list)
    for (const name of ['Nombre', 'Descripción', 'Notas', 'Dirección']) {
      await expect(page.getByRole('columnheader', { name: new RegExp(`^${name}`) })).toBeVisible()
    }
    await expect(
      page.getByRole('row').filter({ hasText: deportes }).locator('.cell-posts'),
    ).toHaveText('1')

    const openDeleteBox = async (name: string) => {
      await page.goto(list)
      await page.getByRole('link', { name, exact: true }).click()
      await expect(page).toHaveURL(/\/admin\/collections\/categories\/\d+/)
      await page.getByRole('button', { name: 'Eliminar', exact: true }).click()
      await expect(page.getByRole('heading', { name: `¿Eliminar ${name}?` })).toBeVisible()
    }

    await openDeleteBox(sinNotas)
    await expect(page.getByText('No tiene notas. Deja de verse en el menú.')).toBeVisible()
    await page.locator('#confirm-action').click()
    await expect(page).toHaveURL(/\/admin\/collections\/categories(\?|$)/)
    await expect(page.getByRole('link', { name: sinNotas, exact: true })).toHaveCount(0)

    await openDeleteBox(deportes)
    await expect(page.getByText('Tiene 1 nota, borradores incluidos.')).toBeVisible()
    await page.locator('.delete-category .react-select').click()
    await page.getByRole('option', { name: politica, exact: true }).click()
    await expect(page.getByText(`1 nota pasa a ${politica}.`)).toBeVisible()
    await expect(
      page.getByText(`La dirección /categoria/${deportesSlug} pasa a llevar a ${politica}.`),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Pasar y eliminar' }).click()
    await expect(page).toHaveURL(/\/admin\/collections\/categories(\?|$)/)

    // The old address leads to Política, which now lists the moved post.
    await page.goto(`/categoria/${deportesSlug}`)
    await expect(page).toHaveURL(`/categoria/${politicaSlug}`)
    await expect(page.getByRole('link', { name: `Gol ${marker}` })).toBeVisible()
  })
})
