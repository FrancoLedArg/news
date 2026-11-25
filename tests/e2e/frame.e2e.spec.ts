import { test, expect, type Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { testImageFile } from '../helpers/testImage'

// Short names, so six of them fit the header's one line like real categories do.
const marker = `m${Date.now() % 100000}`
const names = [
  'Política',
  'Deportes',
  'Cultura',
  'Economía',
  'Policiales',
  'Sociedad',
  'Agro',
  'Ñandú',
  'Barrios',
  'Ámbito',
].map((n) => `${n} ${marker}`)
const newestTitle = (name: string) => `Lo nuevo de ${name}`

let postSlug: string
let categorySlug: string

const header = (page: Page) => page.getByRole('banner')
const headerNav = (page: Page) => page.getByRole('navigation', { name: 'Categorías' })
const sectionsButton = (page: Page) => header(page).getByRole('button', { name: 'Secciones' })
const panel = (page: Page) => page.getByRole('navigation', { name: 'Secciones', exact: true })
const ours = (texts: string[]) => texts.map((t) => t.trim()).filter((t) => t.endsWith(marker))

test.describe('The site frame', () => {
  test.beforeAll(async () => {
    const payload = await getPayload({ config })
    const imageId = (
      await payload.create({
        collection: 'images',
        data: { alt: marker },
        file: await testImageFile({ width: 2000, height: 1125 }),
      })
    ).id
    for (const name of names) {
      const category = await payload.create({ collection: 'categories', data: { name } })
      const publish = (title: string) =>
        payload.create({
          collection: 'posts',
          data: {
            title,
            highlight: title.split(' ')[0],
            summary: 'Bajada',
            coverImage: imageId,
            categories: [category.id],
            _status: 'published',
          },
        })
      await publish(`Una vieja de ${name}`)
      postSlug = (await publish(newestTitle(name))).slug!
      categorySlug = category.slug!
    }
  })

  test.afterAll(async () => {
    const payload = await getPayload({ config })
    await payload.delete({ collection: 'posts', where: { title: { like: marker } } })
    await payload.delete({ collection: 'categories', where: { name: { like: marker } } })
    await payload.delete({ collection: 'images', where: { alt: { equals: marker } } })
  })

  test('every public page shows the BOTICA logo, the header and the footer, in the new look', async ({
    page,
  }) => {
    for (const path of [
      '/',
      `/nota/${postSlug}`,
      `/categoria/${categorySlug}`,
      '/nota/no-existe',
    ]) {
      await page.goto(path)
      await expect(header(page).getByRole('link', { name: 'BOTICA, portada' })).toBeVisible()
      await expect(sectionsButton(page)).toBeVisible()
      const footer = page.getByRole('contentinfo')
      await expect(footer.getByRole('link', { name: 'BOTICA, portada' })).toBeVisible()
      // The footer links every category.
      expect(ours(await footer.getByRole('link').allTextContents()).sort()).toEqual(
        [...names].sort(),
      )
    }
    await page.goto('/')
    await expect(page).toHaveTitle('BOTICA')
    const look = await page.evaluate(() => {
      const css = (el: Element) => getComputedStyle(el)
      return {
        paper: css(document.body).backgroundColor,
        ink: css(document.body).color,
        headline: css(document.querySelector('h1')!).fontFamily,
        text: css(document.body).fontFamily,
        footer: css(document.querySelector('footer')!).backgroundColor,
      }
    })
    expect(look).toMatchObject({
      paper: 'rgb(244, 244, 240)',
      ink: 'rgb(13, 13, 13)',
      footer: 'rgb(13, 13, 13)',
    })
    expect(look.headline).toMatch(/Archivo Black/)
    expect(look.text).toMatch(/Archivo/)
    expect(look.text).not.toMatch(/Archivo Black/)
  })

  test('an address that matches nothing shows the logo too', async ({ page }) => {
    await page.goto('/no-existe-esta-direccion')
    await expect(page.getByRole('link', { name: 'BOTICA, portada' })).toBeVisible()
  })

  test('the header shows the first 6 categories in staff order, then Secciones', async ({
    page,
  }) => {
    await page.goto('/')
    expect(ours(await headerNav(page).getByRole('link').allTextContents())).toEqual(
      names.slice(0, 6),
    )
    // "Secciones" comes after the categories.
    const lastLink = (await headerNav(page).getByRole('link').last().boundingBox())!
    expect((await sectionsButton(page).boundingBox())!.x).toBeGreaterThan(lastLink.x)
  })

  test('Secciones opens every category: the 6 with their newest post, then all A to Z; Esc closes it', async ({
    page,
  }) => {
    await page.goto('/')
    await sectionsButton(page).click()
    await expect(sectionsButton(page)).toHaveAttribute('aria-expanded', 'true')

    const main = panel(page).getByRole('list', { name: 'Principales' })
    for (const name of names.slice(0, 6)) {
      const row = main.getByRole('listitem').filter({ hasText: name })
      await expect(row.getByRole('link', { name: new RegExp(`^${name}`) })).toBeVisible()
      await expect(row).toContainText(newestTitle(name))
    }
    await expect(main.getByRole('listitem').filter({ hasText: names[6] })).toHaveCount(0)

    const index = panel(page).getByRole('list', { name: 'De la A a la Z' })
    expect(ours(await index.getByRole('link').allTextContents())).toEqual([
      `Agro ${marker}`,
      `Ámbito ${marker}`,
      `Barrios ${marker}`,
      `Cultura ${marker}`,
      `Deportes ${marker}`,
      `Economía ${marker}`,
      `Ñandú ${marker}`,
      `Policiales ${marker}`,
      `Política ${marker}`,
      `Sociedad ${marker}`,
    ])

    await page.keyboard.press('Escape')
    await expect(panel(page)).toHaveCount(0)
    await expect(sectionsButton(page)).toBeFocused()
    await expect(sectionsButton(page)).toHaveAttribute('aria-expanded', 'false')

    // A link in the panel leads to its category, and the panel closes.
    await sectionsButton(page).click()
    await panel(page)
      .getByRole('link', { name: `Ñandú ${marker}`, exact: true })
      .click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Ñandú ${marker}`)
    await expect(panel(page)).toHaveCount(0)
  })

  test('"Saltar al contenido" is the first Tab stop, and every link and button shows the focus mark', async ({
    page,
  }) => {
    await page.goto(`/nota/${postSlug}`)
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused()
    await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeInViewport()

    const seen = new Set<string>()
    for (let i = 0; i < 60; i++) {
      const focused = await page.evaluate(() => {
        const el = document.activeElement!
        const ringed = (css: CSSStyleDeclaration) =>
          css.outlineStyle !== 'none' && parseFloat(css.outlineWidth) >= 2
        return {
          what: `${el.tagName} ${el.textContent?.trim().slice(0, 40)}`,
          // A card's link draws the mark around the whole card, on its ::after.
          marked: ringed(getComputedStyle(el)) || ringed(getComputedStyle(el, '::after')),
        }
      })
      // Past the page's last stop: the browser itself, or the dev server's overlay.
      if (/^(BODY|NEXTJS-PORTAL)/.test(focused.what)) break
      expect(focused, focused.what).toMatchObject({ marked: true })
      seen.add(focused.what)
      await page.keyboard.press('Tab')
    }
    expect(seen.size).toBeGreaterThan(10)
  })

  test('with reduce motion on, the panel and the hovers do not animate', async ({ page }) => {
    // Right after the click the panel is still unrolling (clipped) with motion, and whole without it.
    const unrolledRightAway = async () => {
      await sectionsButton(page).click()
      return panel(page).evaluate((el) => getComputedStyle(el).clipPath)
    }
    const whole = /^(none|inset\(0px( 0px)*\))$/

    await page.goto('/')
    expect(await unrolledRightAway()).not.toMatch(whole)
    expect(
      await page.evaluate(
        () => getComputedStyle(document.querySelector('.sweep')!).transitionDuration,
      ),
    ).not.toBe('0s')

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    expect(await unrolledRightAway()).toMatch(whole)
    expect(
      await page.evaluate(
        () => getComputedStyle(document.querySelector('.sweep')!).transitionDuration,
      ),
    ).toBe('0s')
  })

  test('the header has one shape at phone, tablet and desktop widths, and keeps it on scroll', async ({
    page,
  }) => {
    const heights = []
    for (const width of [390, 800, 1023, 1024, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(`/nota/${postSlug}`)
      const box = (await header(page).boundingBox())!
      heights.push(box.height)
      await expect(header(page).getByRole('link', { name: 'BOTICA, portada' })).toBeVisible()
      await expect(sectionsButton(page)).toBeVisible()
      // The category links show from 1024px, like round 3's header A; below that, only "Secciones".
      await expect(headerNav(page)).toBeVisible({ visible: width >= 1024 })
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, `sideways scroll at ${width}px`).toBe(0)

      // Not sticky: it scrolls away with the page, the same size.
      await page.mouse.wheel(0, 600)
      await expect.poll(async () => (await header(page).boundingBox())!.y).toBeLessThan(0)
      expect((await header(page).boundingBox())!.height).toBe(box.height)
    }
    expect(new Set(heights).size).toBe(1)
  })
})
