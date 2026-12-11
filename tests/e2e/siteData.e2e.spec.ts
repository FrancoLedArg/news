import { expect, type Page, test } from '@playwright/test'

import { setSocialLink } from '@/utils/db/socialLinks'
import { addWidgetCheck } from '@/utils/db/widgetChecks'

import { emptyDatabase } from '../helpers/db'
import { admin, login, seedStaff } from '../helpers/login'

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000)
const clock = (at: Date) =>
  new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at)

async function openAsAdmin(page: Page) {
  const { email } = await seedStaff('admin')
  await login(page, email)
  await page.goto(admin('/datos-del-sitio'))
  await expect(page.getByRole('heading', { name: 'Datos del sitio', level: 1 })).toBeVisible()
}

test.describe('Datos del sitio (#182)', () => {
  test.beforeEach(emptyDatabase)

  test('saving Redes changes the site’s footer; an empty field hides that network', async ({
    page,
  }) => {
    await setSocialLink('youtube', 'https://www.youtube.com/@botica')
    await setSocialLink('facebook', 'https://www.facebook.com/botica')
    await openAsAdmin(page)

    await expect(page.getByLabel('YouTube')).toHaveValue('https://www.youtube.com/@botica')
    await expect(page.getByLabel('Instagram')).toHaveValue('')
    await page.getByLabel('Instagram').fill('https://www.instagram.com/botica.sde')
    await page.getByLabel('Facebook').fill('')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByText('Cambios guardados')).toBeVisible()

    await page.goto('/')
    const footer = page.getByRole('contentinfo')
    await expect(footer.getByRole('link', { name: 'Instagram' })).toHaveAttribute(
      'href',
      'https://www.instagram.com/botica.sde',
    )
    await expect(footer.getByRole('link', { name: 'YouTube' })).toBeVisible()
    await expect(footer.getByRole('link', { name: 'Facebook' })).toHaveCount(0)
  })

  test('each field takes only its own network’s links', async ({ page }) => {
    await openAsAdmin(page)
    await page.getByLabel('YouTube').fill('https://www.instagram.com/botica')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByLabel('YouTube')).toHaveAccessibleDescription(
      'Debe ser un enlace de YouTube (youtube.com o youtu.be).',
    )
    await expect(page.getByText('Cambios guardados')).toHaveCount(0)

    await page.goto('/')
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'YouTube' })).toHaveCount(
      0,
    )
  })

  test('asks before leaving with unsaved changes', async ({ page }) => {
    await openAsAdmin(page)
    await page.getByLabel('Facebook').fill('https://www.facebook.com/botica')
    await page
      .getByRole('navigation', { name: 'Menú del panel' })
      .getByRole('link', { name: 'Inicio' })
      .click()
    const dialog = page.getByRole('alertdialog', { name: 'Hay cambios sin guardar. ¿Salir igual?' })
    await dialog.getByRole('button', { name: 'Quedarse' }).click()
    await expect(page).toHaveURL(admin('/datos-del-sitio'))
    await expect(page.getByLabel('Facebook')).toHaveValue('https://www.facebook.com/botica')
  })

  test('shows the last good weather and dollar readings, and "Caído desde" after 1 hour', async ({
    page,
  }) => {
    const weatherAt = minutesAgo(75)
    await addWidgetCheck({
      widget: 'weather',
      checkedAt: weatherAt,
      ok: true,
      data: { temperature: 31.2, sky: 'Despejado', high: 36, low: 22 },
    })
    await addWidgetCheck({ widget: 'weather', checkedAt: minutesAgo(15), ok: false, error: 'x' })
    await addWidgetCheck({
      widget: 'dollar',
      checkedAt: minutesAgo(10),
      ok: true,
      data: {
        oficial: { buy: 1040, sell: 1090, priceAt: minutesAgo(30).toISOString() },
        blue: { buy: 1205, sell: 1225.5, priceAt: minutesAgo(20).toISOString() },
      },
    })
    await openAsAdmin(page)

    const weather = page.getByRole('region', { name: 'Clima (SMN)' })
    await expect(weather.getByText(`Caído desde ${clock(weatherAt)}`)).toBeVisible()
    await expect(weather.getByText('31 °C')).toBeVisible()
    await expect(weather.getByText('Despejado')).toBeVisible()

    const dollar = page.getByRole('region', { name: 'Dólar (DolarApi)' })
    await expect(dollar.getByText(/Caído/)).toHaveCount(0)
    await expect(dollar.getByText('$1.225,50')).toBeVisible()
    // Read only: no boxes to type in.
    await expect(weather.getByRole('textbox')).toHaveCount(0)
    await expect(dollar.getByRole('textbox')).toHaveCount(0)
  })

  test('is not open to a guest', async ({ page }) => {
    const { email } = await seedStaff('guest')
    await login(page, email)
    await page.goto(admin('/datos-del-sitio'))
    await expect(page.getByRole('heading', { name: 'Sin permiso' })).toBeVisible()
  })
})
