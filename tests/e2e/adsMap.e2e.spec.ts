import { test, expect, type Locator, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import type { Block } from '../../src/payload-types.js'
import { login } from '../helpers/login'
import { runDate } from '../helpers/runDate'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'
import { testImageFile } from '../helpers/testImage'

const stamp = Date.now()
const marker = `e2e mapa ${stamp}`
const mapURL = '/admin/mapa-publicidad'

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'blocks', where: { title: { like: marker } }, trash: true })
  await payload.delete({ collection: 'images', where: { alt: { like: marker } } })
}

/** A block named `name` (its image is described "Logo de <name>"), by default a side column ad running this week. */
async function createBlock(name: string, extra: Partial<Block> = {}) {
  const payload = await getPayload({ config })
  const image = await payload.create({
    collection: 'images',
    data: { alt: `Logo de ${name} ${marker}` },
    file: await testImageFile({ width: 600, height: 600 }),
  })
  const promo = extra.type === 'promo'
  return payload.create({
    collection: 'blocks',
    data: {
      type: 'ad',
      [promo ? 'name' : 'advertiser']: `${name} ${marker}`,
      image: image.id,
      startDate: promo ? null : runDate(0),
      endDate: promo ? null : runDate(10),
      location: 'side',
      ...extra,
    },
  })
}

const zone = (page: Page, name: 'Banner' | 'Columna lateral') =>
  page.getByRole('region', { name, exact: true })
// A block's card on the map, by name; it is dragged by its "⋮⋮ Arrastrar" handle.
const handle = (page: Page, name: string) =>
  page.getByRole('button', { name: `Mover ${name} ${marker}`, exact: true })
const card = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ has: handle(page, name) })
// Our blocks on the map, in order; the database is shared, so others may show too.
const ourBlocks = async (where: Locator) =>
  (
    await where
      .getByRole('button', { name: /^Mover / })
      .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  )
    .filter((label) => label?.endsWith(marker))
    .map((label) => label!.replace(/^Mover /, '').replace(` ${marker}`, ''))
// Our blocks on the site, in order, named by their image. The banner is every block outside the side column.
const onSite = async (reader: Page, where: 'Columna lateral' | 'banner') => {
  await reader.goto('/')
  const alts = await reader
    .getByRole('img')
    .evaluateAll(
      (imgs, side) =>
        imgs.filter((i) => !!i.closest('aside') === side).map((i) => i.getAttribute('alt')),
      where !== 'banner',
    )
  return alts
    .filter((alt) => alt?.endsWith(marker))
    .map((alt) => alt!.replace('Logo de ', '').replace(` ${marker}`, ''))
}
// The block's panel from the right, found by its place line.
const panel = (page: Page) =>
  page.getByRole('dialog').filter({ has: page.locator('.collection-edit--blocks') })
const closePanel = async (page: Page) => {
  await panel(page).getByRole('button', { name: 'Close' }).last().click()
  await expect(panel(page)).toBeHidden()
}

async function drag(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!
  const b = (await to.boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + 5, { steps: 20 })
  await page.mouse.up()
  // dnd-kit swallows clicks for 50ms after a drop; a person never clicks that fast.
  await page.waitForTimeout(100)
}

test.describe('The ads map', () => {
  test.describe.configure({ mode: 'serial' })
  // Made for a computer screen, wide enough that the admin keeps its menu open.
  test.use({ viewport: { width: 1600, height: 1000 } })

  test.beforeAll(seedTestStaff)
  test.beforeEach(cleanup)
  test.afterAll(async () => {
    await cleanup()
    await cleanupTestStaff()
  })

  test('logged out, the map sends me to the login page', async ({ page }) => {
    await page.goto(mapURL)
    await expect(page).toHaveURL(/\/admin\/login/)
  })

  test("shows text cards in the site's order with their state; inactive ones stay greyed in place, ended ones apart", async ({
    page,
    browser,
  }) => {
    await createBlock('Primera')
    await createBlock('Apagada', { active: false })
    await createBlock('Segunda', { slots: 2, endDate: runDate(3) })
    await createBlock('Arriba', { type: 'promo', location: 'banner' })
    await createBlock('Vieja', { startDate: runDate(-30), endDate: runDate(-20) })
    await createBlock('Reciente', { startDate: runDate(-30), endDate: runDate(-2) })
    const reader = await (await browser.newContext()).newPage()

    await login({ page, user: testStaff })
    await page.getByRole('link', { name: /^Publicidad/ }).click()
    await expect(page).toHaveURL(mapURL)
    await expect(page.getByRole('heading', { name: 'Publicidad', level: 1 })).toBeVisible()
    const side = zone(page, 'Columna lateral')
    expect(await ourBlocks(side)).toEqual(['Primera', 'Apagada', 'Segunda'])
    expect((await ourBlocks(side)).filter((n) => n !== 'Apagada')).toEqual(
      await onSite(reader, 'Columna lateral'),
    )
    expect(await ourBlocks(zone(page, 'Banner'))).toEqual(['Arriba'])

    await expect(card(page, 'Primera')).toContainText('En el sitio')
    await expect(card(page, 'Primera')).toContainText('Publicidad')
    await expect(card(page, 'Primera')).toContainText('Alto1 espacio')
    await expect(card(page, 'Primera')).toContainText(/Desde\d{2}\/\d{2}\/\d{4}/)
    await expect(card(page, 'Apagada')).toContainText('Inactiva')
    await expect(card(page, 'Segunda')).toContainText('Vence en 3 días')
    await expect(card(page, 'Arriba')).toContainText('Sin fechas: se ve siempre')
    await expect(card(page, 'Arriba')).not.toContainText('Alto')
    // Side cards are as tall as their slots.
    const one = (await card(page, 'Primera').boundingBox())!
    const two = (await card(page, 'Segunda').boundingBox())!
    expect((two.height - 12) / one.height).toBeCloseTo(2, 1)

    await page.getByRole('link', { name: /^Terminadas \(\d+\)$/ }).click()
    await expect(page).toHaveURL(`${mapURL}/terminadas`)
    const rows = await page
      .getByRole('row')
      .filter({ hasText: marker })
      .evaluateAll((trs) => trs.map((tr) => tr.textContent))
    expect(rows.map((r) => (r!.includes('Reciente') ? 'Reciente' : 'Vieja'))).toEqual([
      'Reciente',
      'Vieja',
    ])
    await page.getByRole('link', { name: '← Volver a Publicidad' }).click()
    await expect(page).toHaveURL(mapURL)
  })

  test('a counter lights up its blocks, and a second click undoes it', async ({ page }) => {
    await createBlock('Pronto', { endDate: runDate(2) })
    await createBlock('Tranquila')
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    const soon = page.getByRole('button', { name: /Vencen pronto/ })
    await expect(soon).toContainText(`Pronto ${marker}`)
    await soon.click()
    await expect(soon).toHaveAttribute('aria-pressed', 'true')
    await expect(card(page, 'Tranquila')).toHaveCSS('opacity', '0.25')
    await expect(card(page, 'Pronto')).toHaveCSS('opacity', '1')
    await soon.click()
    await expect(card(page, 'Tranquila')).toHaveCSS('opacity', '1')
  })

  test('"+ Agregar" asks what to add, then a new ad saved in the panel goes to the end of the side column', async ({
    page,
    browser,
  }) => {
    await createBlock('Vieja')
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await zone(page, 'Columna lateral').getByRole('button', { name: '+ Agregar' }).click()
    const pick = page.getByRole('dialog').filter({ hasText: 'Nuevo bloque · Columna lateral' })
    for (const kind of ['Publicidad', 'Promoción propia', 'Widget']) {
      await expect(pick.getByRole('button', { name: new RegExp(`^${kind}`) })).toBeVisible()
    }
    await pick.getByRole('button', { name: /^Publicidad/ }).click()

    await expect(panel(page)).toContainText('Columna lateral · al final')
    await panel(page).getByLabel('Anunciante').fill(`Nueva ${marker}`)
    await panel(page).getByRole('button', { name: 'Create New' }).first().click()
    const upload = page.getByRole('dialog').filter({ hasText: 'Creating new Imagen' })
    const { data, mimetype, name } = await testImageFile({ width: 600, height: 600 })
    const chooser = page.waitForEvent('filechooser')
    await upload.getByRole('button', { name: 'Select a file' }).click()
    await (await chooser).setFiles({ name, mimeType: mimetype, buffer: data })
    // Payload doesn't tie a required field's label to its input, nor a date's label to the picker's input.
    await upload.locator('#field-alt').fill(`Logo de Nueva ${marker}`)
    await upload.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(upload).toBeHidden()
    const day = (offset: number) => runDate(offset).slice(0, 10).split('-').reverse().join('/')
    await panel(page).locator('#field-startDate input').fill(day(0))
    await panel(page).locator('#field-endDate input').fill(day(9))
    // Closes the date picker; Escape would close the whole panel.
    await panel(page).getByText('Columna lateral · al final').click()
    await expect(panel(page)).toContainText('Dura 10 días')
    const created = page.waitForResponse(
      (r) => r.url().includes('/api/blocks') && r.request().method() === 'POST' && r.ok(),
    )
    await panel(page).getByRole('button', { name: 'Save', exact: true }).click()
    await created
    await closePanel(page)

    await expect.poll(() => ourBlocks(zone(page, 'Columna lateral'))).toEqual(['Vieja', 'Nueva'])
    const reader = await (await browser.newContext()).newPage()
    expect(await onSite(reader, 'Columna lateral')).toEqual(['Vieja', 'Nueva'])
  })

  test('"+ Agregar al banner" offers only an ad or a promo', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await zone(page, 'Banner').getByRole('button', { name: '+ Agregar al banner' }).click()
    const pick = page.getByRole('dialog').filter({ hasText: 'Nuevo bloque · Banner' })
    await expect(pick.getByRole('button', { name: /^Promoción propia/ })).toBeVisible()
    await expect(pick.getByRole('button', { name: /^Widget/ })).toHaveCount(0)
  })

  test('a drop saves the new order at once, on the site too; a block never moves to the other place', async ({
    page,
    browser,
  }) => {
    await createBlock('Primera')
    await createBlock('Segunda')
    await createBlock('Promo', { type: 'promo' })
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await expect(page.getByRole('button', { name: 'Guardar cambios' })).toHaveCount(0)

    const saved = page.waitForResponse((r) => r.url().includes('/api/blocks/move'))
    await drag(page, handle(page, 'Segunda'), card(page, 'Primera'))
    expect((await saved).ok()).toBe(true)
    await expect(page.getByText('Orden guardado')).toBeVisible()
    expect(await ourBlocks(zone(page, 'Columna lateral'))).toEqual(['Segunda', 'Primera', 'Promo'])
    const reader = await (await browser.newContext()).newPage()
    expect(await onSite(reader, 'Columna lateral')).toEqual(['Segunda', 'Primera', 'Promo'])

    await drag(page, handle(page, 'Promo'), zone(page, 'Banner').getByRole('list'))
    await page.reload()
    expect(await ourBlocks(zone(page, 'Banner'))).toEqual([])
    expect(await ourBlocks(zone(page, 'Columna lateral'))).toEqual(['Segunda', 'Primera', 'Promo'])
  })

  test('the panel draws the block in its place; + on Alto makes it taller there and warns when the image no longer fits', async ({
    page,
    browser,
  }) => {
    await createBlock('Arriba')
    await createBlock('Alta')
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await card(page, 'Alta')
      .getByRole('button', { name: `Editar Alta ${marker}` })
      .click()

    await expect(panel(page)).toContainText(/Columna lateral · \d+º/)
    await expect(panel(page)).toContainText(`Arriba ${marker}`)
    // The first one is the drawn block; Payload's image field shows a thumbnail too.
    const drawn = panel(page)
      .getByRole('img', { name: `Logo de Alta ${marker}` })
      .first()
    const before = (await drawn.boundingBox())!
    await panel(page).getByRole('button', { name: 'Más alto' }).click()
    await expect(panel(page).getByText('La imagen es para 1 espacio')).toBeVisible()
    await expect
      .poll(async () => (await drawn.boundingBox())!.height)
      .toBeGreaterThan(before.height * 1.9)
    // Ubicación is not a field: the place shows under the title.
    await expect(panel(page).getByText('Ubicación')).toHaveCount(0)

    const saved = page.waitForResponse(
      (r) => r.url().includes('/api/blocks/') && r.request().method() === 'PATCH' && r.ok(),
    )
    await panel(page).getByRole('button', { name: 'Save', exact: true }).click()
    await saved
    await closePanel(page)
    await expect(card(page, 'Alta')).toContainText('Alto2 espacios')
    const reader = await (await browser.newContext()).newPage()
    await reader.goto('/')
    const siteCard = (name: string) =>
      reader
        .getByRole('complementary', { name: 'Columna lateral' })
        .getByRole('listitem')
        .filter({ has: reader.getByRole('img', { name: `Logo de ${name} ${marker}` }) })
    const one = (await siteCard('Arriba').boundingBox())!
    const two = (await siteCard('Alta').boundingBox())!
    expect(two.height / one.height).toBeCloseTo(2, 1)
  })

  test('"Desactivar" in the state box takes the block off the site at once, and "Activar" brings it back', async ({
    page,
    browser,
  }) => {
    await createBlock('Interruptor')
    const reader = await (await browser.newContext()).newPage()
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await card(page, 'Interruptor').click()
    const state = panel(page).getByRole('group', { name: 'Estado' })
    await expect(state).toContainText('En el sitio')
    await expect(state).toContainText(/Día 1 de 11/)

    await state.getByRole('button', { name: 'Desactivar' }).click()
    await expect(state).toContainText('Inactiva')
    expect(await onSite(reader, 'Columna lateral')).toEqual([])
    await state.getByRole('button', { name: 'Activar' }).click()
    await expect(state).toContainText('En el sitio')
    expect(await onSite(reader, 'Columna lateral')).toEqual(['Interruptor'])

    await state.getByRole('button', { name: 'Desactivar' }).click()
    await expect(state).toContainText('Inactiva')
    await closePanel(page)
    await expect(card(page, 'Interruptor')).toContainText('Inactiva')
  })

  test('"Eliminar" asks first and sends the block to the Papelera: off the map and the site; "⋯" keeps only Duplicar', async ({
    page,
    browser,
  }) => {
    await createBlock('Borrable')
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await card(page, 'Borrable').click()

    await panel(page).locator('.doc-controls__dots').click()
    await expect(page.locator('#action-duplicate')).toBeVisible()
    await expect(page.locator('#action-delete')).toBeHidden()
    await expect(page.locator('#action-create')).toBeHidden()
    // A second click closes the menu; Escape would close the whole panel.
    await panel(page).locator('.doc-controls__dots').click()

    await panel(page).getByRole('button', { name: 'Eliminar', exact: true }).click()
    const confirm = page.getByRole('dialog').filter({ hasText: `¿Eliminar «Borrable ${marker}»?` })
    await expect(confirm).toContainText('Pasa a la Papelera')
    await confirm.getByRole('button', { name: 'Cancelar' }).click()
    await expect(panel(page)).toBeVisible()

    await panel(page).getByRole('button', { name: 'Eliminar', exact: true }).click()
    await confirm.getByRole('button', { name: 'Eliminar', exact: true }).click()
    await expect(panel(page)).toBeHidden()
    await expect(handle(page, 'Borrable')).toHaveCount(0)
    const reader = await (await browser.newContext()).newPage()
    expect(await onSite(reader, 'Columna lateral')).toEqual([])

    await page.goto('/admin/collections/blocks/trash')
    await expect(page.getByRole('row').filter({ hasText: `Borrable ${marker}` })).toBeVisible()
  })
})
