import { test, expect, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

const stamp = Date.now()
const category = `Deportes e2e ${stamp}`
const title = `Nota e2e ${stamp}`
const slug = `nota-e2e-${stamp}`
const newStaffEmail = `e2e-new-staff-${stamp}@example.com`

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'posts', where: { title: { like: `e2e ${stamp}` } } })
  await payload.delete({ collection: 'categories', where: { name: { equals: category } } })
  await payload.delete({ collection: 'staff', where: { email: { equals: newStaffEmail } } })
}

// Waits for the save itself: a toast from an earlier save can still be on screen.
async function publish(page: Page) {
  const saved = page.waitForResponse(
    (r) => r.url().includes('/api/posts/') && r.request().method() === 'PATCH' && r.ok(),
  )
  await page.getByRole('button', { name: 'Publish changes' }).click()
  await saved
}

async function expectNotFound(reader: Page) {
  await reader.goto(`/nota/${slug}`)
  await expect(reader.getByRole('heading', { name: 'Nota no encontrada' })).toBeVisible()
}

test.describe('Posts', () => {
  test.beforeAll(seedTestStaff)
  test.afterAll(async () => {
    await cleanup()
    await cleanupTestStaff()
  })

  test('a staff account cannot be saved without a name', async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto('/admin/collections/staff/create')
    await page.fill('#field-email', newStaffEmail)
    await page.fill('#field-password', 'e2e-test-password')
    await page.fill('#field-confirm-password', 'e2e-test-password')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('The following field is invalid: Nombre')).toBeVisible()

    await page.fill('#field-name', 'Staff nuevo')
    // The admin re-validates the form a moment after typing; saving before that is refused.
    await expect(page.getByText('This field is required.')).toBeHidden()
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page).toHaveURL(/\/admin\/collections\/staff\/\d+/)
  })

  test('staff write, publish, fix, unpublish and delete a post that readers see', async ({
    page,
    browser,
  }) => {
    const reader = await (await browser.newContext()).newPage()
    await login({ page, user: testStaff })

    await test.step('create a category', async () => {
      await page.goto('/admin/collections/categories/create')
      await page.fill('#field-name', category)
      await page.getByRole('button', { name: 'Save' }).click()
      await expect(page).toHaveURL(/\/admin\/collections\/categories\/\d+/)
    })

    await test.step('a draft with only a title is not on the site', async () => {
      await page.goto('/admin/collections/posts/create')
      await page.fill('#field-title', title)
      await page.getByRole('button', { name: 'Save Draft' }).click()
      await expect(page).toHaveURL(/\/admin\/collections\/posts\/\d+/)
      await expectNotFound(reader)
    })

    await test.step('publishing without summary and category is refused, naming them', async () => {
      await page.getByRole('button', { name: 'Publish changes' }).click()
      const toast = page
        .getByRole('listitem')
        .filter({ hasText: 'The following fields are invalid' })
      await expect(toast).toContainText('Bajada')
      await expect(toast).toContainText('Categorías')
      await expectNotFound(reader)
    })

    await test.step('a complete post is published and readable', async () => {
      await page.fill('#field-summary', 'Una bajda con error')
      await page.locator('#field-categories').click()
      await page.getByRole('option', { name: category }).click()
      const body = page.locator('[data-lexical-editor="true"]')
      await body.click()
      await page.keyboard.type('## Un subtítulo')
      await page.keyboard.press('Enter')
      await page.keyboard.type('Texto con **negrita** ')
      await page.keyboard.type('y [un enlace](https://example.com) ')
      await publish(page)

      await reader.goto(`/nota/${slug}`)
      await expect(reader.getByRole('heading', { level: 1 })).toHaveText(title)
      await expect(reader.getByText('Una bajda con error')).toBeVisible()
      await expect(reader.getByText(testStaff.name)).toBeVisible()
      const today = new Intl.DateTimeFormat('es-AR', {
        dateStyle: 'long',
        timeZone: 'America/Argentina/Buenos_Aires',
      }).format(new Date())
      await expect(reader.getByText(today)).toBeVisible()
      await expect(reader.getByRole('heading', { level: 2, name: 'Un subtítulo' })).toBeVisible()
      await expect(reader.locator('strong', { hasText: 'negrita' })).toBeVisible()
      await expect(reader.getByRole('link', { name: 'un enlace' })).toHaveAttribute(
        'href',
        'https://example.com',
      )
    })

    await test.step('a fix shows after saving', async () => {
      await page.fill('#field-summary', 'Una bajada corregida')
      await publish(page)
      await reader.reload()
      await expect(reader.getByText('Una bajada corregida')).toBeVisible()
    })

    await test.step('a new title keeps the original address', async () => {
      await page.fill('#field-title', `Título nuevo e2e ${stamp}`)
      await publish(page)
      await reader.goto(`/nota/${slug}`)
      await expect(reader.getByRole('heading', { level: 1 })).toHaveText(
        `Título nuevo e2e ${stamp}`,
      )
    })

    await test.step('unpublishing hides the post, publishing again brings it back', async () => {
      await page.locator('.doc-controls__popup button').click()
      await page.getByRole('button', { name: 'Unpublish' }).click()
      await page.getByRole('button', { name: 'Confirm' }).click()
      await expect(page.getByText('Unpublished successfully')).toBeVisible()
      await expectNotFound(reader)

      await publish(page)
      await reader.goto(`/nota/${slug}`)
      await expect(reader.getByRole('heading', { level: 1 })).toHaveText(
        `Título nuevo e2e ${stamp}`,
      )
    })

    await test.step('deleting removes the post from the site', async () => {
      await page.locator('.doc-controls__popup button').click()
      await page.getByRole('button', { name: 'Delete' }).click()
      await page.getByRole('button', { name: 'Confirm' }).click()
      await expect(page).toHaveURL(/\/admin\/collections\/posts(\?|$)/)
      await expectNotFound(reader)
    })
  })
})
