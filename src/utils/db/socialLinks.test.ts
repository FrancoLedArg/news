import { beforeEach, describe, expect, it } from 'vitest'

import { readSocialLinks, saveSocialLinks, setSocialLink } from '@/utils/db/socialLinks'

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

  it('saves the Redes form: a filled field sets its link, an empty one removes it', async () => {
    await saveSocialLinks({
      youtube: 'https://www.youtube.com/@botica',
      instagram: 'https://www.instagram.com/botica',
      facebook: 'https://www.facebook.com/botica',
    })
    await saveSocialLinks({
      youtube: 'https://youtu.be/nuevo',
      instagram: '',
      facebook: 'https://www.facebook.com/botica',
    })
    expect(await readSocialLinks()).toEqual([
      { network: 'youtube', url: 'https://youtu.be/nuevo' },
      { network: 'facebook', url: 'https://www.facebook.com/botica' },
    ])
  })

  it('refuses a link to another network and changes nothing', async () => {
    await setSocialLink('youtube', 'https://www.youtube.com/@botica')
    await expect(
      saveSocialLinks({
        youtube: '',
        instagram: 'https://www.youtube.com/@botica',
        facebook: '',
      }),
    ).rejects.toThrow()
    await expect(setSocialLink('facebook', 'https://botica.example')).rejects.toThrow()
    expect(await readSocialLinks()).toEqual([
      { network: 'youtube', url: 'https://www.youtube.com/@botica' },
    ])
  })
})
