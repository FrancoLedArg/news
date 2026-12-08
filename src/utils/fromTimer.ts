import { createHash, timingSafeEqual } from 'node:crypto'

import { env } from '@/config/env'

// Hashing first gives equal lengths, so the comparison takes the same time whatever was sent.
const digest = (value: string) => createHash('sha256').update(value).digest()

/** Whether a call to a private address comes from the cron container: `Authorization: Bearer <REFRESH_SECRET>`. */
export function fromTimer(req: Request) {
  const secret = env.REFRESH_SECRET
  const given = req.headers.get('authorization') ?? ''
  return Boolean(secret) && timingSafeEqual(digest(given), digest(`Bearer ${secret}`))
}
