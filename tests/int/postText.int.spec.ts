import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { PostText } from '@/components/PostText'
import { embedNetwork } from '@/lib/links'

describe('the "Video o red social" link check', () => {
  it.each([
    ['https://www.youtube.com/watch?v=Q4rT8vLmPz0', 'YouTube'],
    ['https://youtu.be/Q4rT8vLmPz0', 'YouTube'],
    ['https://www.instagram.com/p/DbX7kq2sR1m/', 'Instagram'],
    ['https://x.com/botica/status/1890000000000000000', 'X'],
    ['https://twitter.com/botica/status/1890000000000000000', 'X'],
    ['https://www.facebook.com/botica/videos/123456789/', 'Facebook'],
    ['https://fb.watch/abc123/', 'Facebook'],
  ])('accepts %s as %s', (url, network) => {
    expect(embedNetwork(url)).toBe(network)
  })

  it.each([
    'https://www.tiktok.com/@botica/video/1',
    'https://notyoutube.com/watch?v=1',
    'youtube.com/watch?v=1',
    'javascript:alert(1)//youtube.com',
    '',
  ])('refuses %s', (url) => {
    expect(embedNetwork(url)).toBeUndefined()
  })
})

const text = (value: string) => ({
  type: 'text',
  text: value,
  format: 0,
  detail: 0,
  mode: 'normal',
  style: '',
  version: 1,
})

const paragraph = (...children: object[]) => ({
  type: 'paragraph',
  children,
  direction: 'ltr',
  format: '',
  indent: 0,
  textFormat: 0,
  version: 1,
})

const block = (fields: object) => ({ type: 'block', fields, format: '', version: 2 })

const render = (...children: object[]) =>
  renderToStaticMarkup(
    createElement(PostText, {
      data: {
        root: { type: 'root', children, direction: 'ltr', format: '', indent: 0, version: 1 },
      } as never,
    }),
  )

describe('the post text on the site', () => {
  it('opens every link in a new tab', () => {
    const html = render(
      paragraph(text('Según '), {
        type: 'link',
        fields: { url: 'https://botica.com.ar/nota/otra' },
        children: [text('el cronograma')],
        direction: 'ltr',
        format: '',
        indent: 0,
        version: 3,
      }),
    )
    expect(html).toContain(
      '<a href="https://botica.com.ar/nota/otra" rel="noopener noreferrer" target="_blank">el cronograma</a>',
    )
  })

  it('shows a Cita with who said it, a Pregunta, and a video link', () => {
    const html = render(
      block({ blockType: 'quote', text: 'Vamos a estirar los cortes.', author: 'Raúl Herrera' }),
      block({ blockType: 'question', text: '¿Hay riesgo de que falte agua?' }),
      block({ blockType: 'embed', url: 'https://youtu.be/Q4rT8vLmPz0' }),
    )
    expect(html).toContain('Vamos a estirar los cortes.')
    expect(html).toContain('Raúl Herrera')
    expect(html).toContain('¿Hay riesgo de que falte agua?')
    expect(html).toMatch(
      /<a href="https:\/\/youtu.be\/Q4rT8vLmPz0"[^>]*target="_blank"[^>]*>[^<]*YouTube/,
    )
  })

  it('shows a photo with its caption and credit', () => {
    const html = render({
      type: 'upload',
      relationTo: 'images',
      value: { id: 1, alt: 'El río', url: '/media/rio.webp', width: 800, height: 1000 },
      fields: { caption: 'El río Dulce, ayer.', credit: 'Foto: Lucía Paz' },
      format: '',
      version: 3,
    })
    expect(html).toContain('alt="El río"')
    expect(html).toContain('El río Dulce, ayer.')
    expect(html).toContain('Foto: Lucía Paz')
  })
})
