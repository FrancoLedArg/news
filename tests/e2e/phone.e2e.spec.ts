import { expect, test } from '@playwright/test'

import { slugify } from '@/utils/slugify'

import { categoryNames } from '../../scripts/seedData'
import { admin, login, seedStaff } from '../helpers/login'
import { seedSite } from '../helpers/seed'

let newest: string

/** The page is no wider than the phone: nothing makes the screen scroll sideways. */
const fitsTheScreen = async (page: import('@playwright/test').Page, path: string) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(
    390,
  )

// Every public screen at phone width (CODING_STANDARDS): nothing spills sideways, and no script error.
test.describe('Public pages on a phone (390px)', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test.beforeAll(async () => {
    newest = (await seedSite()).postTitles[0]
  })

  test('Home, a category and a post fit the screen with no script errors', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))

    const pages = [
      '/',
      '/pagina/2',
      `/categoria/${slugify(categoryNames[0])}`,
      `/nota/${slugify(newest)}`,
      '/no-existe',
    ]
    for (const path of pages) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await fitsTheScreen(page, path)
    }
    expect(errors).toEqual([])
  })

  test('every admin screen fits the screen (#184)', async ({ page }) => {
    await login(page, (await seedStaff('admin')).email)
    const firstLink = async (list: string) => {
      await page.goto(admin(list))
      return page
        .locator(`main a[href^="${list}/"]:not([href$="/nueva"]):not([href$="/nuevo"])`)
        .first()
        .getAttribute('href')
    }
    const post = await firstLink('/notas')
    const pages = [
      '/',
      '/notas',
      '/notas?estado=papelera',
      '/notas/nueva',
      post!,
      '/categorias',
      '/categorias/nueva',
      (await firstLink('/categorias'))!,
      '/publicidad',
      '/publicidad?estado=papelera',
      '/publicidad/terminadas',
      '/estadisticas',
      post!.replace('/notas/', '/estadisticas/'),
      '/staff',
      '/staff/nuevo',
      (await firstLink('/staff'))!,
      '/cuenta',
      '/datos-del-sitio',
      post!.replace('/notas/', '/vista-previa/'),
    ]
    for (const path of pages) {
      await page.goto(admin(path))
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
      await fitsTheScreen(page, path)
    }
  })

  test('shows a cover whole in its 16:9 frame (ADR 0016)', async ({ page }) => {
    await page.goto('/')
    const cover = page.getByRole('article').first().getByRole('img').first()
    await expect(cover).toHaveCSS('object-fit', 'contain')
  })
})
