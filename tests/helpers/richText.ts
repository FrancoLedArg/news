import type { Post } from '../../src/payload-types'

// Builders for a post's text (Lexical JSON), the way the editor saves it.

export const text = (t: string) => ({
  type: 'text',
  text: t,
  format: 0,
  detail: 0,
  mode: 'normal',
  style: '',
  version: 1,
})

export const paragraph = (t: string) => ({
  type: 'paragraph',
  version: 1,
  format: '',
  indent: 0,
  direction: null,
  textFormat: 0,
  children: t ? [text(t)] : [],
})

export const heading = (t: string, tag = 'h2') => ({
  type: 'heading',
  tag,
  version: 1,
  format: '',
  indent: 0,
  direction: null,
  children: [text(t)],
})

export const block = (fields: Record<string, unknown>) => ({
  type: 'block',
  version: 2,
  format: '',
  fields: { id: crypto.randomUUID().slice(0, 24), blockName: '', ...fields },
})

export const richText = (...children: Record<string, unknown>[]) =>
  ({
    root: { type: 'root', version: 1, format: '', indent: 0, direction: null, children },
  }) as unknown as NonNullable<Post['body']>
