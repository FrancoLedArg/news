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
  await payload.delete({ collection: 'blocks', where: { title: { like: marker } } })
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
      endDate: promo ? null : runDate(7),
      location: 'side',
      ...extra,
    },
  })
}

const zone = (page: Page, name: 'Banner' | 'Columna lateral') =>
  page.getByRole('region', { name, exact: true })
// A block on the map, by name; it is dragged by its image.
const handle = (page: Page, name: string) =>
  page.getByRole('button', { name: `Mover ${name} ${marker}`, exact: true })
const mapBlock = (page: Page, name: string) =>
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

async function drag(page: Page, from: Locator, to: Locator, where: 'above' | 'center' = 'center') {
  const a = (await from.boundingBox())!
  const b = (await to.boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, where === 'above' ? b.y + 5 : b.y + b.height / 2, {
    steps: 20,
  })
  await page.mouse.up()
  // dnd-kit swallows clicks for 50ms after a drop; a person never clicks that fast.
  await page.waitForTimeout(100)
}

async function saveMap(page: Page) {
  const saved = page.waitForResponse((r) => r.url().includes('/api/blocks/map'))
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  return saved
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

  test("shows the banner and the side column with the site's blocks, in the site's order", async ({
    page,
    browser,
  }) => {
    await createBlock('Primera')
    await createBlock('Apagada', { active: false })
    await createBlock('Segunda', { slots: 2 })
    await createBlock('Arriba', { type: 'promo', location: 'banner' })
    const reader = await (await browser.newContext()).newPage()

    await login({ page, user: testStaff })
    await page.getByRole('link', { name: 'Mapa de publicidad', exact: true }).click()
    await expect(page).toHaveURL(mapURL)
    const side = zone(page, 'Columna lateral')
    expect(await ourBlocks(side)).toEqual(['Primera', 'Apagada', 'Segunda'])
    expect((await ourBlocks(side)).filter((n) => n !== 'Apagada')).toEqual(
      await onSite(reader, 'Columna lateral'),
    )
    expect(await ourBlocks(zone(page, 'Banner'))).toEqual(await onSite(reader, 'banner'))
    expect(await ourBlocks(zone(page, 'Banner'))).toEqual(['Arriba'])

    // Side blocks are as tall as their slots, with their real image.
    const one = (await mapBlock(page, 'Primera').boundingBox())!
    const two = (await mapBlock(page, 'Segunda').boundingBox())!
    expect(two.height / one.height).toBeCloseTo(2, 1)
    await expect(handle(page, 'Primera').locator('img')).toHaveAttribute(
      'alt',
      `Logo de Primera ${marker}`,
    )
  })

  test('"+" in the side column creates an ad at the end of the side column, on the map and the site', async ({
    page,
    browser,
  }) => {
    await createBlock('Vieja')
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await zone(page, 'Columna lateral')
      .getByRole('link', { name: /Agregar un bloque/ })
      .click()
    await expect(page).toHaveURL(/blocks\/create\?location=side/)
    await expect(page.getByRole('main').getByText('Columna lateral', { exact: true })).toBeVisible()
    await page.getByLabel('Anunciante').fill(`Nueva ${marker}`)
    await page.getByRole('button', { name: 'Crear' }).click()
    const drawer = page.getByRole('dialog').filter({ hasText: 'Creando Imagen' })
    const { data, mimetype, name } = await testImageFile({ width: 600, height: 600 })
    const chooser = page.waitForEvent('filechooser')
    await drawer.getByRole('button', { name: 'Selecciona un archivo' }).click()
    await (await chooser).setFiles({ name, mimeType: mimetype, buffer: data })
    // Payload doesn't tie a required field's label to its input, nor a date's label to the picker's input.
    await drawer.locator('#field-alt').fill(`Logo de Nueva ${marker}`)
    await drawer.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(drawer).toBeHidden()
    const day = (offset: number) => runDate(offset).slice(0, 10).split('-').reverse().join('/')
    await page.locator('#field-startDate input').fill(day(0))
    await page.locator('#field-endDate input').fill(day(7))
    await page.keyboard.press('Escape')
    const created = page.waitForResponse(
      (r) => r.url().includes('/api/blocks') && r.request().method() === 'POST' && r.ok(),
    )
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await created

    await page.goto(mapURL)
    expect(await ourBlocks(zone(page, 'Columna lateral'))).toEqual(['Vieja', 'Nueva'])
    const reader = await (await browser.newContext()).newPage()
    expect(await onSite(reader, 'Columna lateral')).toEqual(['Vieja', 'Nueva'])
  })

  test('"+" in the banner creates a promo in the banner, on the map and the site', async ({
    page,
    browser,
  }) => {
    const payload = await getPayload({ config })
    await payload.create({
      collection: 'images',
      data: { alt: `Logo de Arriba ${marker}` },
      file: await testImageFile({ width: 1200, height: 200 }),
    })
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await zone(page, 'Banner').getByRole('link', { name: 'Agregar un bloque en Banner' }).click()
    await expect(page).toHaveURL(/blocks\/create\?location=banner/)
    await expect(page.getByRole('main').getByText('Banner', { exact: true })).toBeVisible()
    // Payload's select has no accessible name.
    await page.locator('#field-type').click()
    await page.getByRole('option', { name: 'Promoción propia', exact: true }).click()
    await page.getByLabel('Nombre (solo lo ve el equipo)').fill(`Arriba ${marker}`)
    await page.getByRole('button', { name: 'Elegir de los existentes' }).first().click()
    await page
      .getByRole('dialog')
      .getByRole('row', { name: new RegExp(`Logo de Arriba ${marker}`) })
      .getByRole('button')
      .click()
    const created = page.waitForResponse(
      (r) => r.url().includes('/api/blocks') && r.request().method() === 'POST' && r.ok(),
    )
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await created

    await page.goto(mapURL)
    expect(await ourBlocks(zone(page, 'Banner'))).toEqual(['Arriba'])
    const reader = await (await browser.newContext()).newPage()
    expect(await onSite(reader, 'banner')).toEqual(['Arriba'])
  })

  test('dragging a side block above another and saving changes the order on the site', async ({
    page,
    browser,
  }) => {
    await createBlock('Primera')
    await createBlock('Segunda')
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await drag(page, handle(page, 'Segunda'), handle(page, 'Primera'), 'above')
    expect(await ourBlocks(zone(page, 'Columna lateral'))).toEqual(['Segunda', 'Primera'])

    const reader = await (await browser.newContext()).newPage()
    expect(await onSite(reader, 'Columna lateral')).toEqual(['Primera', 'Segunda'])
    expect((await saveMap(page)).ok()).toBe(true)
    await expect(page.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled()
    expect(await onSite(reader, 'Columna lateral')).toEqual(['Segunda', 'Primera'])
  })

  test('dragging a promo from the side column to the banner and saving moves it on the site', async ({
    page,
    browser,
  }) => {
    await createBlock('Promo', { type: 'promo' })
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await drag(page, handle(page, 'Promo'), zone(page, 'Banner').getByRole('list'))
    expect(await ourBlocks(zone(page, 'Banner'))).toEqual(['Promo'])
    expect((await saveMap(page)).ok()).toBe(true)

    const reader = await (await browser.newContext()).newPage()
    expect(await onSite(reader, 'Columna lateral')).toEqual([])
    expect(await onSite(reader, 'banner')).toEqual(['Promo'])
  })

  test('deleting a block asks first; after saving it is gone from the site and its image stays in the library', async ({
    page,
    browser,
  }) => {
    const block = await createBlock('Borrable')
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await mapBlock(page, 'Borrable')
      .getByRole('button', { name: /^Borrar/ })
      .click()
    const modal = page.getByRole('dialog').filter({ hasText: 'Borrar bloque' })
    await expect(modal).toContainText('La imagen queda en la biblioteca')
    await modal.getByRole('button', { name: 'Cancelar' }).click()
    await expect(handle(page, 'Borrable')).toBeVisible()

    // A block moved before it is deleted is deleted too.
    await drag(page, handle(page, 'Borrable'), zone(page, 'Banner').getByRole('list'))
    await mapBlock(page, 'Borrable')
      .getByRole('button', { name: /^Borrar/ })
      .click()
    await modal.getByRole('button', { name: 'Borrar', exact: true }).click()
    await expect(handle(page, 'Borrable')).toHaveCount(0)
    const reader = await (await browser.newContext()).newPage()
    expect(await onSite(reader, 'Columna lateral')).toEqual(['Borrable'])

    expect((await saveMap(page)).ok()).toBe(true)
    expect(await onSite(reader, 'Columna lateral')).toEqual([])
    await page.goto(`/admin/collections/images/${(block.image as { id: number }).id}`)
    await expect(page.locator('#field-alt')).toHaveValue(`Logo de Borrable ${marker}`)
  })

  test('"Descartar" undoes moves, and leaving with unsaved changes warns', async ({ page }) => {
    await createBlock('Primera')
    await createBlock('Segunda')
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await drag(page, handle(page, 'Segunda'), handle(page, 'Primera'), 'above')
    await drag(page, handle(page, 'Primera'), zone(page, 'Banner').getByRole('list'))
    expect(await ourBlocks(zone(page, 'Banner'))).toEqual(['Primera'])

    await page.getByRole('button', { name: 'Descartar' }).click()
    expect(await ourBlocks(zone(page, 'Columna lateral'))).toEqual(['Primera', 'Segunda'])
    expect(await ourBlocks(zone(page, 'Banner'))).toEqual([])

    await drag(page, handle(page, 'Segunda'), handle(page, 'Primera'), 'above')
    let warning = ''
    page.once('dialog', (dialog) => {
      warning = dialog.message()
      return dialog.dismiss()
    })
    await page.getByRole('link', { name: 'Notas' }).first().click()
    await expect.poll(() => warning).toContain('cambios sin guardar')
    await expect(page).toHaveURL(mapURL)

    const unload = page.waitForEvent('dialog')
    await page.close({ runBeforeUnload: true })
    expect((await unload).type()).toBe('beforeunload')
  })

  test('blocks off the site that day are grey with the reason, for any date', async ({ page }) => {
    await createBlock('Apagada', { active: false })
    await createBlock('Semana')
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    await expect(mapBlock(page, 'Apagada')).toContainText('Inactiva')
    await expect(handle(page, 'Apagada')).toHaveCSS('filter', 'grayscale(1)')
    await expect(mapBlock(page, 'Semana')).not.toContainText('Vencida')
    await expect(handle(page, 'Semana')).toHaveCSS('filter', 'none')

    await page.getByLabel('Ver el sitio el día').fill(runDate(10).slice(0, 10))
    await expect(mapBlock(page, 'Semana')).toContainText('Vencida')
    await expect(handle(page, 'Semana')).toHaveCSS('filter', 'grayscale(1)')
  })

  test('two banner blocks on the site today show a warning', async ({ page }) => {
    await createBlock('Banner uno', { type: 'promo', location: 'banner' })
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    const warning = page.getByRole('status').filter({ hasText: 'bloques del banner' })
    await expect(warning).toHaveCount(0)

    await createBlock('Banner dos', { type: 'promo', location: 'banner' })
    await page.reload()
    await expect(warning).toBeVisible()
  })

  test('saving a map someone else saved first is refused', async ({ page, context }) => {
    await createBlock('Primera')
    await createBlock('Segunda')
    await login({ page, user: testStaff })
    await page.goto(mapURL)
    const other = await context.newPage()
    await other.goto(mapURL)

    await drag(other, handle(other, 'Segunda'), handle(other, 'Primera'), 'above')
    expect((await saveMap(other)).ok()).toBe(true)

    await mapBlock(page, 'Primera')
      .getByRole('button', { name: /^Borrar/ })
      .click()
    await page.getByRole('dialog').getByRole('button', { name: 'Borrar', exact: true }).click()
    expect((await saveMap(page)).status()).toBe(409)
    await expect(
      page.getByRole('alert').filter({ hasText: 'Otra persona cambió el mapa' }),
    ).toHaveText('Otra persona cambió el mapa. Recargá para ver los cambios.')
    expect(await ourBlocks(zone(other, 'Columna lateral'))).toEqual(['Segunda', 'Primera'])
  })

  test('the block form shows where the block sits, read-only, with a link to the map', async ({
    page,
  }) => {
    const block = await createBlock('Formulario')
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/blocks/${block.id}`)
    await expect(page.getByRole('main').getByText('Columna lateral', { exact: true })).toBeVisible()
    // Payload's read-only select has no role or state to check, only its class.
    await expect(
      page.locator('#field-location .react-select--is-disabled, .rs__control--is-disabled').first(),
    ).toBeVisible()
    await expect(page.getByText(/Puesto \d+ en esta ubicación/)).toBeVisible()
    await page.getByRole('link', { name: 'Mover en el mapa' }).click()
    await expect(page).toHaveURL(mapURL)
  })
})
