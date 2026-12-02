import { test, expect } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

// Payload's own words for its "choose existing" button, from its Spanish strings.
const chooseExisting = 'Elegir de los existentes'
const marker = `selector e2e ${Date.now()}`

// Photos only come from the computer (#109). Payload has no setting to drop "choose existing", so custom.scss hides
// it; these fail if a Payload update brings it back.
test.describe('Upload fields offer no earlier photos', () => {
  test.use({ viewport: { width: 1600, height: 1000 } })
  test.beforeAll(seedTestStaff)
  test.afterAll(async () => {
    const payload = await getPayload({ config })
    await payload.delete({ collection: 'posts', where: { title: { like: marker } }, trash: true })
    await cleanupTestStaff()
  })

  test('a banner ad: its image and its phone image upload from the computer only', async ({
    page,
  }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/mapa-publicidad')
    await page
      .getByRole('region', { name: 'Banner', exact: true })
      .getByRole('button', { name: '+ Agregar al banner' })
      .click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^Publicidad/ })
      .click()
    const panel = page.getByRole('dialog').filter({ has: page.locator('.collection-edit--blocks') })

    await expect(panel.locator('.upload__createNewToggler')).toHaveCount(2)
    for (const create of await panel.locator('.upload__createNewToggler').all()) {
      await expect(create).toBeVisible()
    }
    // Payload still renders the button (so the class name is still right), only hidden.
    await expect(panel.locator('.upload__listToggler')).toHaveCount(2)
    await expect(panel.getByRole('button', { name: chooseExisting })).toHaveCount(0)
  })

  // Insertar → Foto in the text is checked in postText.e2e.spec.ts.
  test('the post form: the main photo uploads from the computer only', async ({ page }) => {
    const payload = await getPayload({ config })
    const { id } = await payload.create({
      collection: 'posts',
      data: { title: `Sin foto ${marker}` },
      draft: true,
    })
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/posts/${id}`)
    await expect(page.locator('.cover-photo__drop')).toBeVisible()
    await expect(page.getByRole('button', { name: chooseExisting })).toHaveCount(0)
  })
})
