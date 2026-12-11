import { expect, type Page, test } from '@playwright/test'
import sharp from 'sharp'

import { argentinaDay, oneDay } from '@/utils/argentinaTime'
import { addBlock, blocksForMap, saveBlock } from '@/utils/db/blocks'
import { addImage } from '@/utils/db/images'
import { emptyDatabase } from '../helpers/db'
import { admin, login, seedStaff } from '../helpers/login'

/** An Argentina day `offset` days from today, as the blocks table stores it. */
const day = (offset: number) => argentinaDay(new Date(Date.now() + offset * oneDay))
let images = 0
const art = () =>
  addImage({ filename: `aviso-${++images}.webp`, alt: 'Aviso', width: 300, height: 300 })
const ad = async (name: string, from: number, to: number, more = {}) =>
  saveBlock({
    location: 'side',
    type: 'ad',
    name,
    startDate: day(from),
    endDate: day(to),
    imageId: (await art()).id,
    ...more,
  })

const place = (page: Page, name: 'Banner' | 'Columna lateral') =>
  page.getByRole('list', { name }).getByRole('listitem')
const card = (page: Page, name: string) => place(page, 'Columna lateral').filter({ hasText: name })
const panel = (page: Page) => page.getByRole('dialog').first()
const toast = (page: Page, message: string) =>
  expect(page.getByRole('status').filter({ hasText: message })).toBeVisible()

test.describe('Publicidad: the ads map and the ad panel (#180)', () => {
  test.beforeEach(async ({ page }) => {
    await emptyDatabase()
    await login(page, (await seedStaff('admin')).email)
  })

  test('draws each block as a text card in its place, with the counters and Terminadas', async ({
    page,
  }) => {
    await saveBlock({
      location: 'banner',
      type: 'ad',
      name: 'Corralón El Progreso',
      startDate: day(-10),
      endDate: day(60),
      imageId: (await art()).id,
    })
    await ad('Farmacia Central', -20, 3)
    await addBlock({ type: 'widget', location: 'side', widget: 'weather' })
    await saveBlock({
      location: 'side',
      type: 'promo',
      name: 'Boletín',
      slots: 2,
      imageId: (await art()).id,
    })
    await addBlock({ type: 'ad', location: 'side', advertiser: 'Fuerza Gym', active: false })
    await ad('La Estrella', 5, 30)
    await ad('Óptica Visión', -40, -10)

    await page.goto(admin('/publicidad'))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Publicidad')
    await expect(page.getByRole('button', { name: /^2 En el sitio/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /^1 Vencen pronto/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /^1 Empiezan pronto/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /^1 Inactivas/ })).toBeVisible()

    await expect(place(page, 'Banner')).toHaveCount(1)
    await expect(place(page, 'Banner')).toContainText('En el sitioCorralón El ProgresoPublicidad')
    await expect(place(page, 'Columna lateral')).toHaveCount(5)
    await expect(card(page, 'Farmacia Central')).toContainText('Vence en 3 días')
    await expect(card(page, 'Boletín')).toContainText('Sin fechas: se ve siempre')
    await expect(card(page, 'Boletín')).toContainText('Alto2 espacios')
    await expect(card(page, 'La Estrella')).toContainText('Empieza el')
    await expect(card(page, 'Clima')).toContainText('Widget')
    await expect(page.getByText('Inactiva', { exact: true })).toBeVisible()
    await expect(card(page, 'Óptica Visión')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Guardar cambios' })).toHaveCount(0)

    const soon = page.getByRole('button', { name: /Vencen pronto/ })
    await soon.click()
    await expect(soon).toHaveAttribute('aria-pressed', 'true')
    await soon.click()
    await expect(soon).toHaveAttribute('aria-pressed', 'false')

    await page.getByRole('link', { name: 'Terminadas (1)' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Terminadas')
    await expect(page.getByRole('row').filter({ hasText: 'Óptica Visión' })).toContainText(
      'PublicidadColumna lateral',
    )
    await page.getByRole('button', { name: 'Editar «Óptica Visión»' }).click()
    await expect(panel(page)).toContainText(/Terminó el.*Duró 31 días/)
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
    await page.getByRole('link', { name: 'Volver a Publicidad' }).click()
    await expect(page).toHaveURL(admin('/publicidad'))
  })

  test('moves a block inside its place and saves at once, by dragging or with the arrows', async ({
    page,
  }) => {
    for (const widget of ['weather', 'dollar', 'mostRead'] as const)
      await addBlock({ type: 'widget', location: 'side', widget })
    await addBlock({ type: 'promo', location: 'banner', name: 'Boletín' })
    await addBlock({ type: 'promo', location: 'banner', name: 'Radio' })
    const order = async (location: 'banner' | 'side') =>
      (await blocksForMap())
        .filter((b) => b.location === location)
        .map((b) => b.widget ?? b.name)
        .join(',')
    await page.goto(admin('/publicidad'))

    // Drag Boletín by its handle to below Radio. The banner does not take side blocks.
    const from = (await page.getByRole('button', { name: 'Mover «Boletín»' }).boundingBox())!
    const last = (await place(page, 'Banner').last().boundingBox())!
    const x = from.x + from.width / 2
    await page.mouse.move(x, from.y + from.height / 2)
    await page.mouse.down()
    // One move a frame, as a hand does: the list reorders while the card passes the other.
    for (let i = 1; i <= 20; i++) {
      await page.mouse.move(x, from.y + ((last.y + last.height - from.y) * i) / 20)
      await page.waitForTimeout(16)
    }
    await page.mouse.up()
    await expect.poll(() => order('banner')).toBe('Radio,Boletín')

    await page.getByRole('button', { name: 'Mover «Más leídas»' }).focus()
    await page.keyboard.press('ArrowUp')
    await expect.poll(() => order('side')).toBe('weather,mostRead,dollar')

    await page.reload()
    await expect(place(page, 'Banner')).toContainText(['Radio', 'Boletín'])
    await expect(place(page, 'Columna lateral')).toContainText(['Clima', 'Más leídas', 'Dólar'])
  })

  test('adds a block: the banner takes no widget, and a side promo gets its image and height', async ({
    page,
  }) => {
    await page.goto(admin('/publicidad'))
    await page.getByRole('button', { name: 'Agregar al banner' }).click()
    await expect(panel(page)).toContainText('¿Qué desea agregar en el banner?')
    await expect(panel(page).getByRole('button', { name: /^Publicidad/ })).toBeVisible()
    await expect(panel(page).getByRole('button', { name: /^Widget/ })).toHaveCount(0)
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click()

    await page.getByRole('button', { name: 'Agregar', exact: true }).click()
    await expect(panel(page).getByRole('button', { name: /^Widget/ })).toBeVisible()
    await panel(page)
      .getByRole('button', { name: /^Promoción propia/ })
      .click()
    await expect(panel(page)).toContainText('Nueva promoción')
    await expect(panel(page)).toContainText('Columna lateral · al final')

    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByText('Falta el nombre.')).toBeVisible()
    await expect(page.getByText('Falta la imagen.')).toBeVisible()

    await page.getByLabel('Nombre (solo lo ve el equipo)').fill('Boletín por WhatsApp')
    // Only a full http(s) address (#166), never a page of our own site.
    await page.getByLabel('Enlace').fill('/publicidad')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(
      page.getByText('Use una dirección que empiece con http:// o https://.'),
    ).toBeVisible()
    await page.getByLabel('Enlace').fill('')
    await page.getByRole('button', { name: 'Más alto' }).click()
    await page.getByRole('button', { name: 'Elegir imagen' }).click()
    const photoWindow = page.getByRole('dialog', { name: 'Imagen del anuncio' })
    await expect(photoWindow).toContainText('Columna lateral · 2 espacios (1 × 2)')
    const png = await sharp({
      create: { width: 300, height: 600, channels: 3, background: '#128c4a' },
    })
      .png()
      .toBuffer()
    await photoWindow
      .locator('input[type="file"]')
      .setInputFiles({ name: 'boletin.png', mimeType: 'image/png', buffer: png })
    await photoWindow.getByLabel('Descripción').fill('Boletín por WhatsApp')
    await photoWindow.getByRole('button', { name: 'Guardar' }).click()
    await expect(photoWindow).toHaveCount(0)
    await expect(panel(page).getByRole('button', { name: 'Cambiar imagen' })).toBeVisible()

    await page.getByRole('button', { name: 'Guardar' }).click()
    await toast(page, 'Cambios guardados')
    await expect(card(page, 'Boletín por WhatsApp')).toContainText('Alto2 espacios')
    const [saved] = await blocksForMap()
    expect(saved).toMatchObject({ type: 'promo', name: 'Boletín por WhatsApp', slots: 2 })
    expect(saved.image).toMatchObject({ width: 300, height: 600 })

    // A widget's height is fixed: Más leídas takes 2 slots.
    await page.getByRole('button', { name: 'Agregar', exact: true }).click()
    await panel(page)
      .getByRole('button', { name: /^Widget/ })
      .click()
    await page.getByLabel('Widget', { exact: true }).selectOption('Más leídas')
    await expect(panel(page)).toContainText('siempre ocupa 2 espacios')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(card(page, 'Más leídas')).toContainText('Alto2 espacios')
  })

  test('gives focus back to Editar when the drawer closes', async ({ page }) => {
    await ad('Ruta 9 Automotores', -1, 59)
    await page.goto(admin('/publicidad'))
    const edit = card(page, 'Ruta 9 Automotores').getByRole('button', { name: 'Editar' })
    await edit.click()
    await expect(panel(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(panel(page)).toBeHidden()
    await expect(edit).toBeFocused()
  })

  test('edits an ad: its run, Desactivar at once, unsaved changes and Eliminar', async ({
    page,
  }) => {
    await ad('Ruta 9 Automotores', -1, 59)
    await page.goto(admin('/publicidad'))
    await card(page, 'Ruta 9 Automotores').getByRole('button', { name: 'Editar' }).click()
    await expect(panel(page)).toContainText('Columna lateral · 1º')
    await expect(panel(page)).toContainText('Día 2 de 61')
    await expect(panel(page)).toContainText('Dura 61 días')
    await expect(page.getByLabel('Anunciante')).toHaveValue('Ruta 9 Automotores')
    await expect(page.getByLabel('Lugar')).toHaveCount(0)

    // Unsaved changes ask before closing.
    await page.getByLabel('Hasta').fill(day(29))
    await expect(panel(page)).toContainText('Dura 31 días')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Quedarse' }).click()
    await page.getByRole('button', { name: 'Guardar' }).click()
    await toast(page, 'Cambios guardados')
    expect((await blocksForMap())[0].endDate).toBe(day(29))

    // Desactivar saves at once, with no Guardar.
    await card(page, 'Ruta 9 Automotores').click()
    await page.getByRole('button', { name: 'Desactivar' }).click()
    await toast(page, 'Desactivada: ya no se ve en el sitio')
    await expect(page.getByRole('button', { name: 'Activar' })).toBeVisible()
    expect((await blocksForMap())[0].active).toBe(false)
    await page.getByRole('button', { name: 'Activar' }).click()
    await expect(page.getByRole('button', { name: 'Desactivar' })).toBeVisible()

    // No Duplicar anywhere (#165): the panel has no ⋯ menu.
    await expect(page.getByRole('button', { name: 'Más acciones' })).toHaveCount(0)

    // Eliminar asks, then the block goes to the Papelera; Restaurar brings it back as Inactiva.
    await page.getByRole('button', { name: 'Eliminar' }).click()
    await expect(
      page.getByRole('alertdialog', { name: '¿Eliminar «Ruta 9 Automotores»?' }),
    ).toBeVisible()
    await page
      .getByRole('alertdialog', { name: '¿Eliminar «Ruta 9 Automotores»?' })
      .getByRole('button', { name: 'Eliminar' })
      .click()
    await toast(page, '«Ruta 9 Automotores» pasó a la Papelera')
    await expect(card(page, 'Ruta 9 Automotores')).toHaveCount(0)

    await page.getByRole('link', { name: 'Papelera' }).click()
    await expect(page).toHaveURL(admin('/publicidad?estado=papelera'))
    await page.getByLabel('Seleccionar «Ruta 9 Automotores»').check()
    await page.getByRole('button', { name: 'Restaurar' }).click()
    await toast(page, 'Bloque restaurado')
    await expect(page.getByText('La Papelera está vacía.')).toBeVisible()
    await page.getByRole('link', { name: 'Publicidad', exact: true }).first().click()
    await expect(card(page, 'Ruta 9 Automotores')).toHaveCount(1)
    await expect(card(page, 'Ruta 9 Automotores')).toContainText('Inactiva')
  })
})
