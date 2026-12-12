import * as z from 'zod'

/** A row's id: a Postgres `integer` (ADR 0015), so a bigger number from a form or an address is refused. */
export const dbId = z.number().int().positive().max(2_147_483_647)

/** The id in an admin address (`/posts/12`), or undefined when it can't be a row's: the page answers 404. */
export function idParam(value: string) {
  const id = /^\d{1,10}$/.test(value) ? Number(value) : NaN
  return dbId.safeParse(id).data
}
