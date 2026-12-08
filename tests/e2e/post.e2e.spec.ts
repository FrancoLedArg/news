import { expect, test } from '@playwright/test'

import { addCategory } from '../../src/utils/db/categories'
import { addPost } from '../../src/utils/db/posts'
import { seedSite } from '../helpers/seed'

let titles: string[]

test.describe('Post page', () => {
  test.beforeAll(async () => {
    titles = (await seedSite()).postTitles
  })

  test('shows the title, summary, cover with its caption, date, text and credits', async ({
    page,
  }) => {
    await page.goto('/')
    await page.getByRole('link', { name: titles[0] }).click()
    // The first article is the post; the cards of "Seguí leyendo" come after it.
    const article = page.getByRole('article').first()
    await expect(article.getByRole('heading', { level: 1 })).toHaveText(titles[0])
    await expect(article.getByText('Una bajada corta')).toBeVisible()
    await expect(article.getByRole('img', { name: 'Foto 1' })).toBeVisible()
    await expect(article.getByText('Epígrafe de la foto.')).toBeVisible()
    await expect(article.locator('time')).toBeVisible()
    // The text: paragraphs with bold and italic, a Subtítulo and a list (#162 adds the cards).
    await expect(article.locator('strong')).toHaveText('Esta es una nota de prueba')
    await expect(article.locator('em')).toHaveText('opinar')
    await expect(article.getByRole('heading', { level: 2 })).toHaveText('Qué se sabe')
    await expect(article.getByRole('listitem')).toHaveCount(2)
    await expect(article.getByText('Redacción BOTICA')).toBeVisible()
  })

  test('a post that was never published is not found', async ({ page }) => {
    await addPost({ title: 'Borrador secreto', summary: 'Bajada', categoryIds: [] })
    const response = await page.goto('/nota/borrador-secreto')
    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: 'Nota no encontrada' })).toBeVisible()
  })

  test('ends with "Seguí leyendo": the 3 newest other posts of its main category', async ({
    page,
  }) => {
    await page.goto('/')
    await page.getByRole('link', { name: titles[0] }).click()
    await expect(page.getByRole('heading', { name: 'Seguí leyendo' })).toBeVisible()
    // Seed: post 1's main category is Política, like every sixth post.
    await expect(page.locator('article h3')).toHaveText([titles[6], titles[12], titles[18]])
  })

  test('fills "Seguí leyendo" with the newest posts of any category', async ({ page }) => {
    const lonely = await addCategory({ name: 'Turismo' })
    await addPost({
      title: 'Nota sola en su categoría',
      summary: 'Bajada',
      categoryIds: [lonely.id],
      publishedAt: new Date(),
    })
    await page.goto('/nota/nota-sola-en-su-categoria')
    await expect(page.getByRole('heading', { name: 'Seguí leyendo' })).toBeVisible()
    await expect(page.locator('article h3')).toHaveText(titles.slice(0, 3))
  })
})
