import { expect, type Page, test } from '@playwright/test'
import sharp from 'sharp'

import { addCategory } from '@/utils/db/categories'
import { addImage } from '@/utils/db/images'
import { adminPostsPage, postForEdit, publishPost, savePost, trashPost } from '@/utils/db/posts'
import { emptyDatabase } from '../helpers/db'
import { admin, login, seedStaff } from '../helpers/login'

const toast = (page: Page, message: string) =>
  expect(page.getByRole('region', { name: 'Avisos' }).getByText(message)).toBeVisible()
const state = (page: Page) => page.getByText(/^Estado:/)
const falta = (page: Page) => page.getByText('Falta:').locator('..')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function photo() {
  return {
    name: 'lluvia.jpg',
    mimeType: 'image/jpeg',
    buffer: await sharp({
      create: { width: 1600, height: 900, channels: 3, background: '#3366aa' },
    })
      .jpeg()
      .toBuffer(),
  }
}

test.describe('The post form (#177)', () => {
  let sports: number
  let staffId: number

  test.beforeEach(async ({ page }) => {
    await emptyDatabase()
    sports = (await addCategory({ name: 'Deportes' })).id
    await addCategory({ name: 'Política' })
    const staff = await seedStaff('guest')
    staffId = Number(staff.id)
    await login(page, staff.email)
  })

  /** A complete post, published at once. */
  async function livePost(title: string) {
    const cover = await addImage({ filename: 'tapa.webp', alt: 'Tapa', width: 1200, height: 675 })
    const { id } = await savePost(
      { title, summary: 'Bajada publicada.', categoryIds: [sports], coverImageId: cover.id },
      staffId,
    )
    await publishPost(id)
    return id
  }

  test('the photo window opens on Elegir archivo, keeps Shift+Tab inside, and gives focus back', async ({
    page,
  }) => {
    await page.goto(admin('/notas/nueva'))
    const cover = page.getByRole('button', { name: 'Foto de portada (obligatorio)' })
    await cover.click()
    const window = page.getByRole('dialog')
    await expect(window.getByRole('button', { name: 'Elegir archivo' })).toBeFocused()

    await window.getByRole('heading').click()
    await page.keyboard.press('Shift+Tab')
    await expect(window.locator(':focus')).toHaveCount(1)

    await page.keyboard.press('Escape')
    await expect(window).toBeHidden()
    await expect(cover).toBeFocused()
  })

  test('saves nothing on opening; the first typing creates the post and moves to its address', async ({
    page,
  }) => {
    await page.goto(admin('/notas/nueva'))
    await expect(state(page)).toContainText('Borrador')
    await page.waitForTimeout(2500)
    expect((await adminPostsPage({ page: 1 })).total).toBe(0)

    await page.getByLabel('Título').fill('Lluvia en la capital')
    await page.waitForURL(/\/notas\/\d+$/)
    await expect(page.getByText('/nota/lluvia-en-la-capital')).toBeVisible()
    await expect(page.getByText('Escrita por Martín Ruiz')).toBeVisible()

    await page.getByRole('textbox', { name: 'Texto' }).fill('Llovió toda la noche.')
    const id = Number(page.url().split('/').pop())
    await expect.poll(async () => (await postForEdit(id))?.body).not.toBeNull()
    await page.reload()
    await expect(page.getByLabel('Título')).toHaveValue('Lluvia en la capital')
    await expect(page.getByRole('textbox', { name: 'Texto' })).toHaveText('Llovió toda la noche.')
    await expect(page.getByText('20 / 80')).toBeVisible()
    expect((await adminPostsPage({ page: 1 })).total).toBe(1)
  })

  test('lists what is missing, jumps to it, and publishes once the post is complete', async ({
    page,
  }) => {
    const { id } = await savePost({ title: 'Lluvia en la capital' }, staffId)
    await page.goto(admin(`/notas/${id}`))
    await expect(falta(page).getByRole('button')).toHaveText([
      'Categorías',
      'Bajada',
      'Foto de portada',
    ])
    await falta(page).getByRole('button', { name: 'Bajada' }).click()
    await expect(page.getByLabel('Bajada')).toBeFocused()

    await button(page, 'Publicar').click()
    await toast(page, 'No se pudo publicar. Revise los campos marcados.')
    await expect(page.getByText('Este campo es obligatorio.')).toHaveCount(3)

    await page.getByLabel('Categorías').selectOption('Deportes')
    await expect(page.getByText('Deportesprincipal')).toBeVisible()
    await page.getByLabel('Bajada').fill('Cayeron 80 milímetros.')
    await page.getByLabel('Foto de portada').click()
    const window = page.getByRole('dialog')
    await window.locator('input[type="file"]').setInputFiles(await photo())
    await window.getByLabel('Descripción').fill('La plaza bajo la lluvia')
    await window.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('img', { name: 'La plaza bajo la lluvia' })).toBeVisible()
    await page.getByLabel('Epígrafe').fill('La plaza, a la mañana.')
    await expect(falta(page)).toBeHidden()

    await button(page, 'Publicar').click()
    await toast(page, 'Publicada.')
    await expect(state(page)).toContainText('Publicada')
    await page.goto('/nota/lluvia-en-la-capital')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lluvia en la capital')
    await expect(page.getByText('La plaza, a la mañana.')).toBeVisible()
  })

  test('keeps changes to a live post aside: Vista previa shows them, Publicar cambios puts them up', async ({
    page,
  }) => {
    const id = await livePost('Lluvia')
    await page.goto(admin(`/notas/${id}`))
    await expect(state(page)).toContainText('Publicada')
    await expect(button(page, 'Publicar cambios')).toBeDisabled()

    await page.getByLabel('Título').fill('Lluvia fuerte')
    await expect(state(page)).toContainText('Pendiente')
    await page.goto('/nota/lluvia')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lluvia')

    await page.goto(admin(`/notas/${id}`))
    const [preview] = await Promise.all([
      page.waitForEvent('popup'),
      button(page, 'Vista previa').click(),
    ])
    // Staff trying the preview are not readers: no visit and no share click is counted (#177).
    const counted: string[] = []
    preview.on('request', (request) => {
      if (new URL(request.url()).pathname === '/count') counted.push(request.url())
    })
    await expect(preview.getByRole('heading', { level: 1 })).toHaveText('Lluvia fuerte')
    await preview.getByRole('button', { name: 'Copiar enlace' }).first().click()
    await preview.waitForTimeout(500)
    expect(counted).toEqual([])
    const bar = preview.getByRole('region', { name: 'Vista previa' })
    await expect(bar.getByRole('link', { name: 'Salir' })).toBeVisible()
    await bar.getByRole('link', { name: 'Volver a editar' }).click()
    await expect(preview.getByLabel('Título')).toHaveValue('Lluvia fuerte')
    await preview.close()

    await button(page, 'Publicar cambios').click()
    await toast(page, 'Cambios publicados.')
    await expect(state(page)).toContainText('Publicada')
    await page.goto('/nota/lluvia')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lluvia fuerte')
  })

  test('drops waiting changes with Descartar, and takes a post off the site with Despublicar', async ({
    page,
  }) => {
    const id = await livePost('Lluvia')
    await page.goto(admin(`/notas/${id}`))
    await page.getByLabel('Título').fill('Otro título')
    await expect(state(page)).toContainText('Pendiente')

    await button(page, 'Descartar').click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Descartar' }).click()
    await toast(page, 'Cambios descartados.')
    await expect(page.getByLabel('Título')).toHaveValue('Lluvia')
    await expect(state(page)).toContainText('Publicada')

    await page.getByRole('button', { name: 'Más acciones' }).click()
    await page.getByRole('menuitem', { name: 'Despublicar' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Despublicar' }).click()
    await toast(page, 'Nota despublicada.')
    await expect(button(page, 'Publicar')).toBeVisible()
    const offline = await page.request.get('/nota/lluvia')
    expect(offline.status()).toBe(404)
  })

  test('creates a category from the form, as a guest, keeping what was typed', async ({ page }) => {
    await page.goto(admin('/notas/nueva'))
    await page.getByLabel('Título').fill('Turismo en invierno')
    await page.waitForURL(/\/notas\/\d+$/)
    await page.getByLabel('Bajada').fill('Llegan más visitantes.')
    await page.getByRole('button', { name: '+ Nueva categoría' }).click()
    await page.getByLabel('Nombre de la categoría nueva').fill('deportes')
    await button(page, 'Crear').click()
    await expect(page.getByText('Ya existe una categoría con ese nombre.')).toBeVisible()
    await page.getByLabel('Nombre de la categoría nueva').fill('Turismo')
    await button(page, 'Crear').click()
    await expect(page.getByText('Turismoprincipal')).toBeVisible()
    await expect(page.getByLabel('Bajada')).toHaveValue('Llegan más visitantes.')
    const id = Number(page.url().split('/').pop())
    await expect.poll(async () => (await postForEdit(id))?.categoryIds.length).toBe(1)
  })

  test('sends the post to the Papelera from the ⋯ menu', async ({ page }) => {
    const { id } = await savePost({ title: 'Para borrar' }, staffId)
    await page.goto(admin(`/notas/${id}`))
    await page.getByRole('button', { name: 'Más acciones' }).click()
    await page.getByRole('menuitem', { name: 'Mover a la papelera' }).click()
    await toast(page, 'Nota enviada a la Papelera')
    await page.waitForURL(admin('/notas'))
    expect((await adminPostsPage({ page: 1, state: 'papelera' })).total).toBe(1)
  })

  test('shows why a save was refused, in Spanish', async ({ page }) => {
    const { id } = await savePost({ title: 'En otra pestaña' }, staffId)
    await page.goto(admin(`/notas/${id}`))
    // Someone sends it to the Papelera meanwhile: the next autosave is refused, and says why.
    await trashPost(id)
    await page.getByLabel('Título').fill('En otra pestaña, cambiada')
    await expect(page.getByRole('alert').filter({ hasText: 'Papelera' })).toHaveText(
      'La nota está en la Papelera.',
    )
  })

  test('answers a bad or missing post address with the admin’s Spanish 404', async ({ page }) => {
    for (const path of ['/notas/999999', '/notas/99999999999', '/notas/abc', '/estadisticas/0']) {
      await page.goto(admin(path))
      await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible()
    }
    // A wrong day in the address falls back to the opening period instead of failing.
    await page.goto(admin('/estadisticas?periodo=mes&dia=2026-00-10'))
    await expect(page.getByRole('heading', { name: 'Estadísticas', level: 1 })).toBeVisible()
  })
})
