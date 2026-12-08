import { beforeEach, describe, expect, it } from 'vitest'

import { readSocialLinks, setSocialLink } from '@/utils/db/socialLinks'

import { emptyDatabase } from '../../../tests/helpers/db'

describe('Social links', () => {
  beforeEach(emptyDatabase)

  it('shows only the networks that have a link', async () => {
    expect(await readSocialLinks()).toEqual([])
    await setSocialLink('instagram', 'https://www.instagram.com/botica')
    expect(await readSocialLinks()).toEqual([
      { network: 'instagram', url: 'https://www.instagram.com/botica' },
    ])
  })

  it('keeps one link per network: saving again replaces it', async () => {
    await setSocialLink('youtube', 'https://www.youtube.com/@vieja')
    await setSocialLink('youtube', 'https://www.youtube.com/@botica')
    await setSocialLink('facebook', 'https://www.facebook.com/botica')
    expect(await readSocialLinks()).toEqual([
      { network: 'youtube', url: 'https://www.youtube.com/@botica' },
      { network: 'facebook', url: 'https://www.facebook.com/botica' },
    ])
  })
})
