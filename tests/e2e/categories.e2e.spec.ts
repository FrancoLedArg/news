import { expect, type Page, test } from '@playwright/test'

import { addCategory } from '@/utils/db/categories'
import { addPost } from '@/utils/db/posts'
import { emptyDatabase } from '../helpers/db'
import { admin, login, seedStaff } from '../helpers/login'

const post = (title: string, categoryIds: number[]) =>
  addPost({ title, summary: 'B', categoryIds, publishedAt: new Date() })

const rows = (page: Page) => page.getByRole('row').filter({ has: page.getByRole('cell') })
const save = (page: Page) => page.getByRole('button', { name: 'Guardar' }).click()
const toast = (page: Page, message: string) =>
  expect(page.getByRole('status').filter({ hasText: message })).toBeVisible()

test.describe('Categorías in the admin (#179)', () => {
  test.beforeEach(async () => {
    await emptyDatabase()
  })

  async function asAdmin(page: Page, path: string) {
    await login(page, (await seedStaff('admin')).email)
    await page.goto(admin(path))
  }

  test('lists every category A to Z with its posts and address, and opens one', async ({
    page,
  }) => {
    const politica = await addCategory({ name: 'Política', description: 'Gobierno y concejos.' })
    const deportes = await addCategory({ name: 'Deportes' })
    await addCategory({ name: 'Turismo' })
    await post('Una', [politica.id])
    await post('Dos', [deportes.id, politica.id])
    await asAdmin(page, '/categorias')

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Categorías')
    await expect(rows(page)).toHaveText([
      /^Deportes—1\/categoria\/deportes$/,
      /^PolíticaGobierno y concejos\.2\/categoria\/politica$/,
      /^Turismo—0\/categoria\/turismo$/,
    ])
    await expect(page.getByText('3 categorías')).toBeVisible()

    await page.getByRole('link', { name: 'Política' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Política')
    await expect(page.getByLabel('Descripción')).toHaveValue('Gobierno y concejos.')
    await expect(page.getByText('20 / 160')).toBeVisible()
  })

  test('creates a category, checking the name first', async ({ page }) => {
    await addCategory({ name: 'Deportes' })
    await asAdmin(page, '/categorias')
    await page.getByRole('link', { name: 'Nueva categoría' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nueva categoría')
    await expect(
      page.getByRole('textbox', { name: 'Nombre (obligatorio)', exact: true }),
    ).toBeVisible()

    await save(page)
    await expect(page.getByText('Falta el nombre.')).toBeVisible()
    await page.getByLabel('Nombre').fill('deportes')
    await save(page)
    await expect(page.getByText('Ya existe una categoría con ese nombre.')).toBeVisible()

    await page.getByLabel('Nombre').fill('Interior Provincial')
    await expect(page.getByText('/categoria/interior-provincial')).toBeVisible()
    await page.getByLabel('Descripción').fill('Los pueblos.')
    await expect(page.getByText('12 / 160')).toBeVisible()
    await save(page)
    await toast(page, 'Categoría creada')
    await expect(page).toHaveURL(/\/categorias\/\d+$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Interior Provincial')
  })

  test('renaming moves the address, and the old one still leads there', async ({ page }) => {
    const { id } = await addCategory({ name: 'Policial' })
    await asAdmin(page, `/categorias/${id}`)

    await page.getByLabel('Nombre').fill('Policiales')
    await save(page)
    await toast(page, 'Cambios guardados')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Policiales')
    await expect(page.getByText('/categoria/policiales', { exact: true })).toBeVisible()
    const olds = page.getByRole('list').filter({ hasText: '/categoria/policial' })
    await expect(olds).toHaveText('/categoria/policial')

    // The public site, on the main address.
    await page.goto('/categoria/policial')
    await expect(page).toHaveURL('/categoria/policiales')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Policiales')
  })

  test('asks before leaving with unsaved changes', async ({ page }) => {
    const { id } = await addCategory({ name: 'Salud' })
    await asAdmin(page, `/categorias/${id}`)

    await page.getByLabel('Descripción').fill('Hospitales.')
    await page
      .getByRole('navigation', { name: 'Ruta' })
      .getByRole('link', { name: 'Categorías' })
      .click()
    const box = page.getByRole('alertdialog', { name: 'Hay cambios sin guardar. ¿Salir igual?' })
    await box.getByRole('button', { name: 'Quedarse' }).click()
    await expect(page.getByLabel('Descripción')).toHaveValue('Hospitales.')

    await page
      .getByRole('navigation', { name: 'Ruta' })
      .getByRole('link', { name: 'Categorías' })
      .click()
    await box.getByRole('button', { name: 'Salir' }).click()
    await expect(page).toHaveURL(admin('/categorias'))
  })

  test('deletes a category without posts after a simple confirm', async ({ page }) => {
    const { id } = await addCategory({ name: 'Turismo' })
    await addCategory({ name: 'Deportes' })
    await asAdmin(page, `/categorias/${id}`)

    await page.getByRole('button', { name: 'Eliminar' }).click()
    const box = page.getByRole('alertdialog', { name: '¿Eliminar Turismo?' })
    await expect(box).toHaveAccessibleDescription('No tiene notas. Deja de verse en el menú.')
    await box.getByRole('button', { name: 'Eliminar' }).click()
    await toast(page, 'Categoría eliminada')
    await expect(page).toHaveURL(admin('/categorias'))
    await expect(rows(page)).toHaveCount(1)
  })

  test('moves the posts of a deleted category to the chosen one', async ({ page }) => {
    const futbol = await addCategory({ name: 'Fútbol' })
    const deportes = await addCategory({ name: 'Deportes' })
    const policiales = await addCategory({ name: 'Policiales' })
    await post('Solo fútbol', [futbol.id])
    await post('Fútbol y policiales', [futbol.id, policiales.id])
    await post('Ya en deportes', [deportes.id, futbol.id])
    await asAdmin(page, `/categorias/${futbol.id}`)

    await page.getByRole('button', { name: 'Eliminar' }).click()
    const box = page.getByRole('alertdialog', { name: '¿Eliminar Fútbol?' })
    await expect(box).toContainText('Tiene 3 notas, borradores incluidos.')
    await expect(box.getByLabel('Pasar las notas a')).toHaveValue(String(deportes.id))
    await expect(box).toContainText(
      '2 notas pasan a Deportes.1 ya está en Deportes: solo pierde Fútbol.',
    )
    await expect(box).toContainText('La dirección /categoria/futbol pasa a llevar a Deportes.')
    await box.getByLabel('Pasar las notas a').selectOption('Policiales')
    await expect(box).toContainText('2 notas pasan a Policiales.1 ya está en Policiales')
    await box.getByLabel('Pasar las notas a').selectOption('Deportes')
    await box.getByRole('button', { name: 'Pasar y eliminar' }).click()

    await toast(page, 'Categoría eliminada')
    await expect(rows(page)).toHaveText([/^Deportes—3/, /^Policiales—1/])
    await page.goto('/categoria/futbol')
    await expect(page).toHaveURL('/categoria/deportes')
  })

  test('is not for guests', async ({ page }) => {
    const { id } = await addCategory({ name: 'Deportes' })
    await login(page, (await seedStaff('guest')).email)
    for (const path of ['/categorias', '/categorias/nueva', `/categorias/${id}`]) {
      await page.goto(admin(path))
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sin permiso')
    }
  })
})
