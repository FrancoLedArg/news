import { isWebLink } from '@/utils/postBody'

/**
 * What the Video card saves for what the writer typed: the link, with `https://` added when it was left out
 * ("youtube.com/watch?v=…"). Anything else that is not a web address saves as empty, which the save accepts and
 * Publicar flags (#169).
 */
export function embedLink(typed: string) {
  const text = typed.trim()
  const link = /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`
  return text && isWebLink(link) ? link : ''
}
