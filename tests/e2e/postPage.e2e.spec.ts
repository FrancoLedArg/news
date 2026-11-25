import { test, expect, type Locator, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import type { Post } from '../../src/payload-types.js'
import { block, heading, paragraph, richText } from '../helpers/richText'
import { testImageFile } from '../helpers/testImage'

const marker = `e2e nota ${Date.now()}`
const paragraphs = (n: number) => Array.from({ length: n }, (_, i) => paragraph(`Párrafo ${i + 1}`))
const credits = 'Entrevista y fotos: Ana Díaz'

let interview: Post
let sixParagraphs: Post
let twoParagraphs: Post

async function cleanup() {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'blocks', where: { title: { like: marker } } })
  await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
  await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
  await payload.delete({ collection: 'images', where: { alt: { like: marker } } })
}

async function expectBefore(first: Locator, second: Locator) {
  const following = await first.evaluate(
    (a, b) => !!(a.compareDocumentPosition(b!) & Node.DOCUMENT_POSITION_FOLLOWING),
    await second.elementHandle(),
  )
  expect(following).toBe(true)
}

const banner = (page: Page) => page.getByRole('img', { name: `Banner ${marker}` })
const sidePromo = (page: Page) => page.getByRole('img', { name: `Promo ${marker}` })
const bodyText = (page: Page, text: string) => page.getByRole('paragraph').filter({ hasText: text })

test.describe('The post page', () => {
  test.beforeAll(async () => {
    await cleanup()
    const payload = await getPayload({ config })
    const image = async (alt: string, width = 2000, height = 1125) =>
      (
        await payload.create({
          collection: 'images',
          data: { alt: `${alt} ${marker}` },
          file: await testImageFile({ width, height }),
        })
      ).id
    const cover = await image('Portada')
    const category = await payload.create({
      collection: 'categories',
      data: { name: `Cultura ${marker}` },
    })
    const publish = (title: string, data: Partial<Post> = {}) =>
      payload.create({
        collection: 'posts',
        data: {
          title: `${title} ${marker}`,
          highlight: title.split(' ')[0],
          summary: `Bajada de ${title}`,
          coverImage: cover,
          categories: [category.id],
          _status: 'published',
          ...data,
        },
      })

    await payload.create({
      collection: 'blocks',
      data: {
        type: 'promo',
        name: `Banner ${marker}`,
        image: await image('Banner', 1200, 200),
        location: 'banner',
      },
    })
    await payload.create({
      collection: 'blocks',
      data: {
        type: 'promo',
        name: `Promo ${marker}`,
        image: await image('Promo', 600, 600),
        location: 'side',
      },
    })

    // Another category's post, so the site has 4 and "Más para leer" fills its gap from it.
    const elsewhere = await payload.create({
      collection: 'categories',
      data: { name: `Campo ${marker}` },
    })
    await publish('Otra sección', { categories: [elsewhere.id] })
    sixParagraphs = await publish('Seis párrafos', { body: richText(...paragraphs(6)) })
    twoParagraphs = await publish('Dos párrafos', { body: richText(...paragraphs(2)) })
    interview = await publish('Ramiro Paz: "El teatro se hace igual"', {
      highlight: 'El teatro',
      credits,
      body: richText(
        paragraph('Lo encontramos en la sala.'),
        block({ blockType: 'question', question: '¿Cómo empezó todo?' }),
        paragraph('Con un sueño y una silla.'),
        block({ blockType: 'quote', quote: 'El teatro se hace igual', author: 'Ramiro Paz' }),
        heading('La sala'),
        block({ blockType: 'question', question: '¿Y ahora?' }),
        paragraph('Ahora seguimos.'),
        paragraph('Volvemos el sábado.'),
      ),
    })
  })

  test.afterAll(cleanup)

  test('an interview shows its Pregunta and Cita blocks, its credits, sharing and "Más para leer"', async ({
    page,
  }) => {
    const errors: string[] = []
    // The site has no favicon yet; the browser asks for one anyway.
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text())
    })
    await page.goto(`/nota/${interview.slug}`)

    const title = page.getByRole('heading', { level: 1 })
    await expect(title).toHaveText(interview.title)
    // The Palabra resaltada stands alone under the highlighter.
    await expect(title.getByText('El teatro', { exact: true })).toHaveCSS(
      'background-image',
      /linear-gradient/,
    )
    await expect(page.getByText('Bajada de Ramiro Paz')).toBeVisible()
    await expect(page.getByText('1 minuto de lectura')).toBeVisible()
    await expect(page.getByRole('img', { name: `Portada ${marker}` }).first()).toHaveAttribute(
      'src',
      /-2000x1125\.webp$/,
    )

    await test.step('a screen reader hears "Pregunta:" and "Respuesta:"', async () => {
      await expect(bodyText(page, '¿Cómo empezó todo?')).toHaveText('Pregunta: ¿Cómo empezó todo?')
      await expect(bodyText(page, 'Con un sueño')).toContainText(
        'Respuesta: Con un sueño y una silla.',
      )
      // The answer dash is drawn, not read.
      await expect(bodyText(page, 'Con un sueño').getByText('—')).toBeVisible()
      await expect(bodyText(page, 'Con un sueño')).toMatchAriaSnapshot(
        '- paragraph: "Respuesta: Con un sueño y una silla."',
      )
      // Only the paragraph right after a Pregunta is an answer.
      await expect(bodyText(page, 'Volvemos el sábado.')).not.toContainText('Respuesta')
    })

    await test.step('the Cita is the "Textual" quote with who said it', async () => {
      const quote = page.getByRole('figure').filter({ has: page.getByRole('blockquote') })
      await expect(quote.getByRole('blockquote')).toHaveText('“El teatro se hace igual”')
      await expect(quote).toContainText('Textual')
      await expect(quote).toContainText('— Ramiro Paz')
    })

    await expect(page.getByText(credits)).toBeVisible()

    await test.step('"Terminaste. Pasala." shares the post, WhatsApp first', async () => {
      const share = page.getByRole('region', { name: 'Terminaste. Pasala.' })
      const links = share.getByRole('link')
      await expect(links.first()).toHaveAccessibleName(/Mandala por WhatsApp/)
      const url = new URL(
        `/nota/${interview.slug}`,
        process.env.SITE_URL || 'http://localhost:3000',
      ).href
      await expect(links.first()).toHaveAttribute('href', new RegExp(encodeURIComponent(url)))
      await expect(share.getByRole('link', { name: /Facebook/ })).toHaveAttribute(
        'href',
        `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
      )
      await expect(share.getByRole('button', { name: 'Copiar link' })).toBeVisible()
    })

    await test.step('"Más para leer" shows 3 other posts', async () => {
      const more = page.getByRole('region', { name: 'Más para leer' })
      await expect(more.getByRole('listitem')).toHaveCount(3)
      await expect(more.getByRole('heading', { name: sixParagraphs.title })).toBeVisible()
      await expect(more.getByRole('heading', { name: interview.title })).toHaveCount(0)
    })

    await test.step('the side column sits beside the opening, the banner before the first Pregunta', async () => {
      await expect(sidePromo(page)).toBeVisible()
      const promo = (await sidePromo(page).boundingBox())!
      const opening = (await bodyText(page, 'Lo encontramos').boundingBox())!
      expect(promo.x).toBeGreaterThan(opening.x + opening.width)
      await expectBefore(bodyText(page, 'Lo encontramos'), banner(page))
      await expectBefore(banner(page), bodyText(page, '¿Cómo empezó todo?'))
    })

    expect(errors).toEqual([])
  })

  test('on a phone, one small ad comes mid-read and nothing scrolls sideways', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`/nota/${interview.slug}`)
    await expect(sidePromo(page)).toBeVisible()
    await expectBefore(bodyText(page, 'Con un sueño'), sidePromo(page))
    await expectBefore(sidePromo(page), page.getByRole('heading', { name: 'Más para leer' }))
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  })

  test('with no subheadings, the banner goes after the 3rd paragraph; a 2-paragraph post gets it at the end', async ({
    page,
  }) => {
    await page.goto(`/nota/${sixParagraphs.slug}`)
    await expectBefore(bodyText(page, 'Párrafo 3'), banner(page))
    await expectBefore(banner(page), bodyText(page, 'Párrafo 4'))

    await page.goto(`/nota/${twoParagraphs.slug}`)
    await expectBefore(bodyText(page, 'Párrafo 2'), banner(page))
    await expectBefore(banner(page), page.getByRole('heading', { name: 'Terminaste. Pasala.' }))
  })

  test('without Créditos, no credit line shows', async ({ page }) => {
    await page.goto(`/nota/${sixParagraphs.slug}`)
    // The sharing end follows the last paragraph directly.
    const before = await page
      .getByRole('region', { name: 'Terminaste. Pasala.' })
      .evaluate((el) => el.previousElementSibling?.textContent)
    expect(before).toMatch(/Párrafo 6$/)
  })
})
