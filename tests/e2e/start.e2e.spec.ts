import { expect, test, type Page } from '@playwright/test'

import { argentinaDay } from '../../src/utils/blockStatus'
import { addBlock } from '../../src/utils/db/blocks'
import { addPost } from '../../src/utils/db/posts'
import { addVisit } from '../../src/utils/db/readerCounts'
import { addWidgetCheck } from '../../src/utils/db/widgetChecks'
import { emptyDatabase } from '../helpers/db'
import { admin, login, seedStaff } from '../helpers/login'

const hour = 60 * 60_000
const menu = (page: Page) => page.getByRole('navigation', { name: 'Menú del panel' })
const box = (page: Page, name: string) => page.getByRole('region', { name, exact: true })

test.describe('The start screen (#104)', () => {
  test.beforeEach(async () => {
    await emptyDatabase()
  })

  test('shows today’s readers, the ads by state, the borradores and the services’ health', async ({
    page,
  }) => {
    const now = new Date()
    const { email } = await seedStaff('admin')
    await addPost({ title: 'Borrador', summary: '', categoryIds: [] })
    await addPost({
      title: 'Pendiente',
      summary: 'B',
      categoryIds: [],
      publishedAt: now,
      draft: {},
    })
    await addPost({ title: 'Publicada', summary: 'B', categoryIds: [], publishedAt: now })
    const today = argentinaDay(now)
    await addBlock({
      type: 'ad',
      location: 'side',
      advertiser: 'Hoy',
      startDate: today,
      endDate: today,
    })
    await addBlock({ type: 'promo', location: 'banner', name: 'Siempre' })
    await addBlock({ type: 'widget', location: 'side', widget: 'weather' })
    await addWidgetCheck({
      widget: 'weather',
      checkedAt: now,
      ok: true,
      data: { temperature: 20, sky: 'Despejado', high: null, low: null },
    })
    const price = { buy: 1, sell: 2, priceAt: now.toISOString() }
    await addWidgetCheck({
      widget: 'dollar',
      checkedAt: new Date(now.getTime() - 2 * hour),
      ok: true,
      data: { oficial: price, blue: price },
    })
    for (let i = 0; i < 3; i++)
      await addVisit({ source: 'whatsapp', device: 'phone', place: 'Tucumán' }, now)

    await login(page, email)

    await expect(page.getByRole('heading', { level: 1, name: 'Hola, Lucía' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Ver el sitio' }).last()).toHaveAttribute(
      'target',
      '_blank',
    )
    // The menu's counts: borradores + pendientes, and the ad that ends today in red.
    await expect(menu(page).getByRole('link', { name: 'Notas' })).toHaveText('Notas2')
    await expect(menu(page).getByRole('link', { name: 'Publicidad' })).toHaveText('Publicidad1')

    const hoy = box(page, 'Hoy')
    await expect(hoy).toContainText('3Visitas hoy')
    await expect(hoy).toContainText('0Compartidas hoy')
    // Keyboard focus shows the day's tip, like hovering.
    await hoy.getByRole('img', { name: 'Hoy, hasta ahora: 3 visitas' }).focus()
    await expect(hoy.getByText('Hoy, hasta ahora', { exact: true })).toBeVisible()
    await expect(box(page, 'De dónde llegan')).toContainText('WhatsApp100 %')
    await expect(box(page, 'Desde dónde leen')).toContainText('Tucumán100 %')

    const ads = box(page, 'Publicidad')
    await expect(ads.getByRole('listitem')).toHaveText([
      'En el sitio1',
      'Vencen pronto1',
      'Empiezan pronto0',
      'Inactivas0',
    ])
    await expect(ads).toHaveClass(/border-hot-line/)
    await expect(box(page, 'Borradores')).toContainText('2')

    await expect(box(page, 'Clima')).toContainText('Funciona')
    await expect(box(page, 'Dólar')).toContainText(/Caído\s*desde \d\d:\d\d/)
    await expect(box(page, 'Dólar')).toHaveClass(/border-hot-line/)

    await hoy.getByRole('link', { name: 'Estadísticas' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Estadísticas' })).toBeVisible()
  })

  test('has no Publicidad box for a guest', async ({ page }) => {
    const { email } = await seedStaff('guest')
    await login(page, email)

    await expect(page.getByRole('heading', { level: 1, name: 'Hola, Martín' })).toBeVisible()
    await expect(box(page, 'Borradores')).toBeVisible()
    await expect(box(page, 'Publicidad')).toHaveCount(0)
  })

  test('stacks on a phone with nothing spilling sideways', async ({ page }) => {
    const { email } = await seedStaff('admin')
    await page.setViewportSize({ width: 390, height: 844 })
    await login(page, email)
    await page.goto(admin('/'))

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  })
})
