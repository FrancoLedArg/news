import { expect, test } from '@playwright/test'

import { setSocialLink } from '@/utils/db/socialLinks'

import { emptyDatabase } from '../helpers/db'
import { seedSite } from '../helpers/seed'

test.describe('The footer (#95)', () => {
  test('links the fixed pages and the networks, with the line and the copyright', async ({
    page,
  }) => {
    await seedSite()
    await page.goto('/')
    const footer = page.getByRole('contentinfo')
    await expect(footer.getByText('Sin pedir permiso.')).toBeVisible()
    await expect(footer.getByText('© 2026 BOTICA, todos los derechos reservados.')).toBeVisible()

    const fixedPages = [
      ['Sobre nosotros', '/sobre-nosotros'],
      ['Publicidad', '/publicidad'],
      ['Contacto', '/contacto'],
      ['Términos y condiciones', '/terminos-y-condiciones'],
      ['Política de privacidad', '/politica-de-privacidad'],
    ]
    const networks = [
      ['YouTube', 'https://www.youtube.com/@botica'],
      ['Instagram', 'https://www.instagram.com/botica'],
      ['Facebook', 'https://www.facebook.com/botica'],
    ]
    for (const [name, href] of [...fixedPages, ...networks]) {
      await expect(footer.getByRole('link', { name, exact: true })).toHaveAttribute('href', href)
    }
    await expect(footer.getByRole('link', { name: 'BOTICA, portada' })).toHaveAttribute('href', '/')
    // Only those links: no categories (they live in the header menu).
    await expect(footer.getByRole('link')).toHaveCount(fixedPages.length + networks.length + 1)
  })

  test('a network with no link is hidden', async ({ page }) => {
    await emptyDatabase()
    await setSocialLink('youtube', 'https://www.youtube.com/@botica')
    await setSocialLink('facebook', 'https://www.facebook.com/botica')
    await page.goto('/')
    const footer = page.getByRole('contentinfo')
    await expect(footer.getByRole('link', { name: 'YouTube' })).toBeVisible()
    await expect(footer.getByRole('link', { name: 'Facebook' })).toBeVisible()
    await expect(footer.getByRole('link', { name: 'Instagram' })).toHaveCount(0)
  })
})
