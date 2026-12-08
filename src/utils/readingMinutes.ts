import { countWords } from './postBody'

/** Minutes to read a post's text (Lexical JSON), at 200 words a minute; at least 1. */
export const readingMinutes = (body: unknown) => Math.max(1, Math.ceil(countWords(body) / 200))
