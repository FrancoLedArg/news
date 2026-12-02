import { test, expect, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestStaff, cleanupTestStaff, testStaff } from '../helpers/seedStaff'

const stamp = Date.now()
const title = `Texto e2e ${stamp}`

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'posts', where: { title: { equals: title } }, trash: true })
}

const toolbar = (page: Page) => page.locator('.post-body .fixed-toolbar')

async function insert(page: Page, item: string) {
  await toolbar(page).locator('[data-dropdown-key="add"]').click()
  await page.locator('.fixed-toolbar__dropdown-items').getByRole('button', { name: item }).click()
}

test.describe('Text editor', () => {
  let postId: number | string

  test.beforeAll(async () => {
    await seedTestStaff()
    const payload = await getPayload({ config })
    postId = (await payload.create({ collection: 'posts', data: { title }, draft: true })).id
  })
  test.afterAll(async () => {
    await cleanup()
    await cleanupTestStaff()
  })

  test.beforeEach(async ({ page }) => {
    await login({ page, user: testStaff })
    await page.goto(`/admin/collections/posts/${postId}`)
    await page.locator('[data-lexical-editor="true"]').click()
  })

  test('the toolbar has only what the post page shows, in the decided order (#107)', async ({
    page,
  }) => {
    // Párrafo ▾ · B · I · Enlace · Lista · Lista numerada · + Insertar ▾
    const groups = toolbar(page).locator('.fixed-toolbar__group:visible')
    await expect(groups).toHaveCount(4)
    await expect(groups.nth(0).locator('[data-dropdown-key="text"]')).toContainText('Párrafo')
    await expect(groups.nth(1).locator('button')).toHaveCount(2)
    await expect(groups.nth(2).locator('button')).toHaveCount(3)
    await expect(groups.nth(2).locator('.toolbar-popup__button-list')).toBeVisible()
    await expect(groups.nth(2).locator('.toolbar-popup__button-listNumbered')).toBeVisible()
    await expect(groups.nth(3).locator('[data-dropdown-key="add"]')).toBeVisible()
    // Screen readers hear the word drawn next to the +.
    await expect(groups.nth(3).locator('[data-dropdown-key="add"]')).toHaveAccessibleName(
      'Insertar',
    )

    await toolbar(page).locator('[data-dropdown-key="text"]').click()
    await expect(page.locator('.fixed-toolbar__dropdown-items button:visible .text')).toHaveText([
      'Párrafo',
      'Subtítulo',
    ])
    await page.keyboard.press('Escape')

    await toolbar(page).locator('[data-dropdown-key="add"]').click()
    await expect(page.locator('.fixed-toolbar__dropdown-items button:visible .text')).toHaveText([
      'Foto',
      'Video o red social',
      'Cita',
      'Pregunta',
    ])
  })

  // Payload's own Foto opens a list of earlier images; ours goes straight to a new upload (#109).
  // This also fails if a Payload update renames the command PostTextFeature takes over.
  test('Foto asks for a file from the computer, not an earlier image', async ({ page }) => {
    await insert(page, 'Foto')
    const drawer = page.locator('.drawer--is-open').last()
    await expect(drawer.locator('input[type=file]')).toBeAttached()
    await expect(drawer.locator('#field-alt')).toBeVisible()
    await expect(page.locator('.list-drawer')).toHaveCount(0)
  })

  test('a video or social post shows its network and a Ver link, never the post itself', async ({
    page,
  }) => {
    await insert(page, 'Video o red social')
    const block = page.locator('.LexicalEditorTheme__block-embed').last()
    // Payload's label inside a block points at a different id than its input, so the input is found by name.
    const link = block.locator('input[name="url"]')

    await link.fill('https://www.tiktok.com/@botica/video/1')
    await expect(block.getByRole('link', { name: 'Ver' })).toHaveCount(0)

    await link.fill('https://www.youtube.com/watch?v=Q4rT8vLmPz0')
    await expect(block.locator('.embed-label__network')).toHaveText('YouTube')
    const ver = block.getByRole('link', { name: 'Ver' })
    await expect(ver).toHaveAttribute('href', 'https://www.youtube.com/watch?v=Q4rT8vLmPz0')
    await expect(ver).toHaveAttribute('target', '_blank')
    await expect(block.locator('iframe')).toHaveCount(0)
  })
})
