import { expect, type Page, test } from '@playwright/test'

import { addCategory } from '@/utils/db/categories'
import { addPost, trashPost } from '@/utils/db/posts'
import { emptyDatabase } from '../helpers/db'
import { admin, login, seedStaff } from '../helpers/login'

const row = (page: Page, title: string) => page.getByRole('row').filter({ hasText: title })
const toasts = (page: Page) => page.getByRole('region', { name: 'Avisos' })

test.describe('Post list and Papelera (#176)', () => {
  let sports: number

  test.beforeEach(async () => {
    await emptyDatabase()
    sports = (await addCategory({ name: 'Deportes' })).id
    await addCategory({ name: 'Política' })
  })

  test('shows each post’s state, category and publish time, with "Ver en el sitio" on live posts only', async ({
    page,
  }) => {
    const { email } = await seedStaff('admin')
    await addPost({ title: 'Borrador del clásico', summary: 'B', categoryIds: [sports] })
    await addPost({
      title: 'Nota despublicada',
      summary: 'B',
      categoryIds: [],
      publishedAt: new Date(),
      published: false,
    })
    await addPost({
      title: 'Nota en el sitio',
      summary: 'B',
      categoryIds: [sports],
      publishedAt: new Date(),
    })
    await login(page, email)
    await page.goto(admin('/notas'))

    await expect(page.getByRole('heading', { name: 'Notas', level: 1 })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Menú del panel' })).toContainText('Notas2')
    const draft = row(page, 'Borrador del clásico')
    await expect(draft).toContainText('Borrador')
    await expect(draft).toContainText('Deportes')
    await expect(draft).toContainText('—')
    await expect(draft.getByRole('link', { name: /^Ver «/ })).toHaveCount(0)
    await expect(row(page, 'Nota despublicada')).toContainText('Pendiente')
    await expect(row(page, 'Nota despublicada').getByRole('link', { name: /^Ver «/ })).toHaveCount(
      0,
    )
    const live = row(page, 'Nota en el sitio')
    await expect(live).toContainText('Publicada')
    await expect(live).toContainText(/Hoy \d\d:\d\d/)
    await expect(live.getByRole('link', { name: /^Ver «/ })).toHaveAttribute('target', '_blank')
    await expect(live.getByRole('link', { name: /^Ver «/ })).toHaveAttribute(
      'href',
      /\/nota\/nota-en-el-sitio$/,
    )

    await page.getByLabel('Estado').selectOption('pendientes')
    await expect(page).toHaveURL(/estado=pendientes/)
    await expect(page.getByRole('row')).toHaveCount(2)
    await expect(row(page, 'Nota despublicada')).toBeVisible()

    await page.getByLabel('Estado').selectOption('')
    await expect(page).not.toHaveURL(/estado=/)
    await page.getByLabel('Categoría').selectOption({ label: 'Deportes' })
    await expect(page.getByRole('row')).toHaveCount(3)

    await page.getByLabel('Buscar por título').fill('clasico')
    await expect(page).toHaveURL(/q=clasico/)
    await expect(page.getByRole('row')).toHaveCount(2)
    await page.getByLabel('Buscar por título').fill('nada de esto')
    await expect(page.getByText('Ninguna nota coincide con «nada de esto».')).toBeVisible()
  })

  test('shows 25 posts a page', async ({ page }) => {
    const { email } = await seedStaff('admin')
    for (let i = 1; i <= 27; i++)
      await addPost({ title: `Nota ${i}`, summary: 'B', categoryIds: [] })
    await login(page, email)
    await page.goto(admin('/notas'))

    const pages = page.getByRole('navigation', { name: 'Páginas' })
    await expect(pages).toContainText('1–25 de 27')
    await pages.getByRole('link', { name: 'Página siguiente' }).click()
    await expect(pages).toContainText('26–27 de 27')
    await expect(page.getByRole('row')).toHaveCount(3)
  })

  test('sends a post to the Papelera with a Deshacer, and takes it off the site', async ({
    page,
  }) => {
    const { email } = await seedStaff('admin')
    await addPost({
      title: 'Choque en la ruta',
      summary: 'B',
      categoryIds: [],
      publishedAt: new Date(),
    })
    await login(page, email)
    await page.goto(admin('/notas'))

    await page.getByRole('button', { name: 'Enviar «Choque en la ruta» a la Papelera' }).click()
    await expect(toasts(page)).toContainText('Nota enviada a la Papelera')
    await expect(row(page, 'Choque en la ruta')).toHaveCount(0)
    expect((await page.request.get('/nota/choque-en-la-ruta')).status()).toBe(404)

    await toasts(page).getByRole('button', { name: 'Deshacer' }).click()
    await expect(row(page, 'Choque en la ruta')).toContainText('Publicada')
    expect((await page.request.get('/nota/choque-en-la-ruta')).status()).toBe(200)
  })

  test('restores posts as borradores and deletes them for good after asking', async ({ page }) => {
    const { email } = await seedStaff('admin')
    const a = await addPost({ title: 'Prueba de nota', summary: 'B', categoryIds: [] })
    const b = await addPost({ title: 'Repetida', summary: 'B', categoryIds: [] })
    const c = await addPost({
      title: 'Estaba en el sitio',
      summary: 'B',
      categoryIds: [],
      publishedAt: new Date(),
    })
    for (const post of [a, b, c]) await trashPost(post.id)
    await login(page, email)
    await page.goto(admin('/notas'))
    await page.getByRole('link', { name: 'Papelera' }).click()

    await expect(page.getByRole('heading', { name: 'Papelera', level: 1 })).toBeVisible()
    await expect(page).toHaveURL(/estado=papelera/)
    await expect(row(page, 'Estaba en el sitio')).toContainText(/Hoy \d\d:\d\d/)

    await page.getByRole('checkbox', { name: 'Seleccionar «Estaba en el sitio»' }).check()
    await expect(page.getByText('1 seleccionada')).toBeVisible()
    await page.getByRole('button', { name: 'Restaurar' }).click()
    await expect(toasts(page)).toContainText('Nota restaurada')
    await expect(row(page, 'Estaba en el sitio')).toHaveCount(0)
    // Back off the site, as a Borrador at the same address (#142).
    expect((await page.request.get('/nota/estaba-en-el-sitio')).status()).toBe(404)

    await page.getByRole('checkbox', { name: 'Seleccionar todas' }).check()
    await page.getByRole('button', { name: 'Eliminar para siempre' }).click()
    const dialog = page.getByRole('alertdialog', { name: '¿Eliminar 2 notas para siempre?' })
    await expect(dialog).toContainText('No se puede deshacer.')
    await dialog.getByRole('button', { name: 'Cancelar' }).click()
    await expect(dialog).toBeHidden()
    await expect(row(page, 'Repetida')).toBeVisible()

    await page.getByRole('button', { name: 'Eliminar para siempre' }).click()
    await dialog.getByRole('button', { name: 'Eliminar para siempre' }).click()
    await expect(toasts(page)).toContainText('2 notas eliminadas para siempre')
    await expect(page.getByText('La Papelera está vacía.')).toBeVisible()

    await page.getByRole('link', { name: 'Notas', exact: true }).first().click()
    await expect(row(page, 'Estaba en el sitio')).toContainText('Borrador')
  })

  test('keeps the Papelera when Restaurar fails offline, and goes to the login when the session is gone', async ({
    page,
  }) => {
    const { email } = await seedStaff('admin')
    await trashPost((await addPost({ title: 'Sin red', summary: 'B', categoryIds: [] })).id)
    await login(page, email)
    await page.goto(admin('/notas?estado=papelera'))

    await page.getByRole('checkbox', { name: 'Seleccionar «Sin red»' }).check()
    await page.context().setOffline(true)
    await page.getByRole('button', { name: 'Restaurar' }).click()
    await expect(toasts(page)).toContainText('No se pudo guardar. Intente de nuevo.')
    await expect(row(page, 'Sin red')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Restaurar' })).toBeFocused()

    await page.context().setOffline(false)
    await page.context().clearCookies()
    await page.getByRole('button', { name: 'Restaurar' }).click()
    await expect(page).toHaveURL(/\/ingresar/)
    await expect(toasts(page)).toHaveCount(0)
  })

  test('puts focus on the table after Restaurar, even when the Papelera empties', async ({
    page,
  }) => {
    const { email } = await seedStaff('admin')
    for (const title of ['Uno', 'Dos'])
      await trashPost((await addPost({ title, summary: 'B', categoryIds: [] })).id)
    await login(page, email)
    await page.goto(admin('/notas?estado=papelera'))

    await page.getByRole('checkbox', { name: 'Seleccionar «Uno»' }).check()
    await page.getByRole('button', { name: 'Restaurar' }).click()
    await expect(toasts(page)).toContainText('Nota restaurada')
    await expect(page.locator(':focus').getByRole('table')).toBeVisible()

    await page.getByRole('checkbox', { name: 'Seleccionar «Dos»' }).check()
    await page.getByRole('button', { name: 'Restaurar' }).click()
    await expect(page.getByText('La Papelera está vacía.')).toBeVisible()
    await expect(page.locator(':focus')).toContainText('La Papelera está vacía.')
  })

  test('the Eliminar para siempre confirm is an alert with its description, and gives focus back', async ({
    page,
  }) => {
    const { email } = await seedStaff('admin')
    await trashPost((await addPost({ title: 'Borrar', summary: 'B', categoryIds: [] })).id)
    await login(page, email)
    await page.goto(admin('/notas?estado=papelera'))

    await page.getByRole('checkbox', { name: 'Seleccionar «Borrar»' }).check()
    const button = page.getByRole('button', { name: 'Eliminar para siempre' }).first()
    await button.click()
    const dialog = page.getByRole('alertdialog', { name: '¿Eliminar 1 nota para siempre?' })
    await expect(dialog).toHaveAccessibleDescription('No se puede deshacer.')
    await dialog.getByRole('button', { name: 'Cancelar' }).click()
    await expect(button).toBeFocused()
  })

  test('puts focus on the table after a post goes to the Papelera, and keeps a Deshacer toast', async ({
    page,
  }) => {
    const { email } = await seedStaff('admin')
    await addPost({ title: 'Quedarse', summary: 'B', categoryIds: [] })
    await addPost({ title: 'Irse', summary: 'B', categoryIds: [] })
    await login(page, email)
    await page.goto(admin('/notas'))

    await page.getByRole('button', { name: 'Enviar «Irse» a la Papelera' }).click()
    await expect(toasts(page)).toContainText('Nota enviada a la Papelera')
    await expect(page.locator(':focus').getByRole('table')).toBeVisible()
    await page.waitForTimeout(6000)
    await expect(toasts(page).getByRole('button', { name: 'Deshacer' })).toBeVisible()
  })

  test('lets a guest restore but not delete for good', async ({ page }) => {
    const { email } = await seedStaff('guest')
    await trashPost((await addPost({ title: 'De un invitado', summary: 'B', categoryIds: [] })).id)
    await login(page, email)
    await page.goto(admin('/notas?estado=papelera'))

    await page.getByRole('checkbox', { name: 'Seleccionar «De un invitado»' }).check()
    await expect(page.getByRole('button', { name: 'Restaurar' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Eliminar para siempre' })).toHaveCount(0)
  })
})
