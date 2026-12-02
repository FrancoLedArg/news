import { test, expect, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import type { Reading } from '../../src/payload-types.js'
import { login } from '../helpers/login'
import { restoreReadings } from '../helpers/readings'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

const started = new Date().toISOString()
const mapURL = '/admin/mapa-publicidad'
let before: Reading

// Widgets carry no name of their own, so ours are the ones made during this run.
async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({
    collection: 'blocks',
    where: { type: { equals: 'widget' }, createdAt: { greater_than_equal: started } },
  })
}

async function setReadings(data: Partial<Reading>) {
  const payload = await getPayload({ config })
  await payload.updateGlobal({ slug: 'readings', data })
}

const sideColumn = (page: Page) => page.getByRole('complementary', { name: 'Columna lateral' })
const widget = (page: Page, name: 'Clima' | 'Dólar') =>
  sideColumn(page).getByRole('region', { name: new RegExp(name) })

test.describe('Weather and dollar widgets', () => {
  test.describe.configure({ mode: 'serial' })
  test.use({ viewport: { width: 1600, height: 1000 } })

  test.beforeAll(async () => {
    await seedTestStaff()
    before = await (await getPayload({ config })).findGlobal({ slug: 'readings' })
  })
  test.afterAll(async () => {
    await cleanup()
    await restoreReadings(await getPayload({ config }), before)
    await cleanupTestStaff()
  })

  test('staff add a weather and a dollar widget to the side column on the map; neither goes in the banner', async ({
    page,
  }) => {
    await login({ page, user: testStaff })
    const side = page.getByRole('region', { name: 'Columna lateral', exact: true })
    const banner = page.getByRole('region', { name: 'Banner', exact: true })
    for (const name of ['Clima', 'Dólar']) {
      await page.goto(mapURL)
      await side.getByRole('button', { name: '+ Agregar' }).click()
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /^Widget/ })
        .click()
      const panel = page
        .getByRole('dialog')
        .filter({ has: page.locator('.collection-edit--blocks') })
      // Payload's select has no accessible name.
      await panel.locator('#field-widget').click()
      await page.getByRole('option', { name, exact: true }).click()
      await expect(panel.getByRole('button', { name: 'Choose from existing' })).toHaveCount(0)
      const created = page.waitForResponse(
        (r) => r.url().includes('/api/blocks') && r.request().method() === 'POST' && r.ok(),
      )
      await panel.getByRole('button', { name: 'Save', exact: true }).click()
      await created
    }

    await page.goto(mapURL)
    for (const name of ['Clima', 'Dólar']) {
      const block = side.getByRole('button', { name: `Mover ${name}`, exact: true })
      const card = page
        .getByRole('listitem')
        .filter({ has: page.getByRole('button', { name: `Mover ${name}`, exact: true }) })
      await expect(card).toContainText('Widget')
      const a = (await block.boundingBox())!
      const b = (await banner.getByRole('list').boundingBox())!
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
      await page.mouse.down()
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 20 })
      await page.mouse.up()
      await expect(banner.getByRole('button', { name: `Mover ${name}` })).toHaveCount(0)
      await expect(block).toBeVisible()
    }
  })

  test('before any refresh, both widgets say they are not available and keep their square slot', async ({
    page,
  }) => {
    await setReadings({ weather: { readAt: null }, dollar: { readAt: null } })
    await page.goto('/')
    await expect(widget(page, 'Clima')).toContainText('Clima no disponible por el momento.')
    await expect(widget(page, 'Dólar')).toContainText(
      'Cotización del dólar no disponible por el momento.',
    )
    for (const name of ['Clima', 'Dólar'] as const) {
      const slot = sideColumn(page)
        .getByRole('listitem')
        .filter({ has: page.getByRole('region', { name: new RegExp(name) }) })
      const box = (await slot.boundingBox())!
      expect(box.height / box.width).toBeCloseTo(1, 1)
    }
  })

  test('after a good reading, the widgets show the weather and the dollar with their sources', async ({
    page,
  }) => {
    const readAt = new Date().toISOString()
    await setReadings({
      weather: { temperature: 22.8, sky: 'Nublado', high: 25.7, low: 19.5, readAt },
      dollar: {
        oficial: { buy: 1565, sell: 1615, priceAt: '2026-11-20T18:55:00.000Z' },
        blue: { buy: 1680, sell: 1700, priceAt: '2026-11-20T21:02:00.000Z' },
        readAt,
      },
    })
    await page.goto('/')
    const weather = widget(page, 'Clima')
    await expect(weather).toContainText('Santiago del Estero')
    await expect(weather).toContainText('23°')
    await expect(weather).toContainText('Nublado')
    await expect(weather).toContainText(/Máx\.?\s*26°/)
    await expect(weather).toContainText(/Mín\.?\s*20°/)
    await expect(weather.getByRole('link', { name: 'Fuente: SMN' })).toHaveAttribute(
      'href',
      /smn\.gob\.ar/,
    )

    const dollar = widget(page, 'Dólar')
    const row = (name: string) => dollar.getByRole('row').filter({ hasText: name })
    await expect(dollar.getByRole('columnheader', { name: 'Compra' })).toBeVisible()
    await expect(dollar.getByRole('columnheader', { name: 'Venta' })).toBeVisible()
    await expect(row('Oficial')).toContainText('$1.565')
    await expect(row('Oficial')).toContainText('$1.615')
    await expect(row('Blue')).toContainText('$1.680')
    await expect(row('Blue')).toContainText('$1.700')
    await expect(dollar).toContainText('Cierre: vie 20/11')
    await expect(dollar.getByRole('link', { name: 'Fuente: DolarApi (DolarHoy)' })).toHaveAttribute(
      'href',
      /dolarapi\.com/,
    )

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await expect(widget(page, 'Dólar')).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  })

  test('staff see the last readings and their times in Datos del sitio, and cannot edit them', async ({
    page,
  }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/globals/readings')
    await expect(page.getByText('Datos del sitio').first()).toBeVisible()
    const temperature = page.getByRole('spinbutton', { name: 'Temperatura (°C)' })
    await expect(temperature).toHaveValue('22.8')
    await expect(temperature).toBeDisabled()
    // Oficial's and blue's prices share their labels; blue comes second.
    await expect(page.getByRole('spinbutton', { name: 'Venta' }).nth(1)).toHaveValue('1700')
    // Payload doesn't tie a date's label to the picker's input.
    await expect(page.locator('#field-weather__readAt input')).not.toHaveValue('')

    // Redes can be edited, and each field takes only its own network's links.
    await page.fill('#field-social__youtube', 'https://www.instagram.com/botica')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Debe ser un enlace de YouTube').first()).toBeVisible()
    await page.fill('#field-social__youtube', 'https://www.youtube.com/@botica')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('updated successfully')).toBeVisible()
    await expect(temperature).toHaveValue('22.8')
  })

  test('the refresh address refuses a call without the secret or with a wrong one', async ({
    request,
  }) => {
    expect((await request.post('/internal/refresh')).status()).toBe(401)
    const wrong = await request.post('/internal/refresh', {
      headers: { authorization: 'Bearer equivocado' },
    })
    expect(wrong.status()).toBe(401)
    expect((await request.get('/internal/refresh')).status()).toBe(405)
  })
})
