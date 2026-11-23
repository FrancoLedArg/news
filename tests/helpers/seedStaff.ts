import { getPayload } from 'payload'
import config from '../../src/payload.config.js'

export const testStaff = {
  name: 'Staff de prueba',
  email: 'e2e-staff@example.com',
  password: 'e2e-test-password',
}

const byEmail = { email: { equals: testStaff.email } }

/**
 * Creates a fresh test staff account for the admin browser tests.
 */
export async function seedTestStaff(): Promise<void> {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'staff', where: byEmail })
  await payload.create({ collection: 'staff', data: testStaff })
}

export async function cleanupTestStaff(): Promise<void> {
  const payload = await getPayload({ config })
  await payload.delete({ collection: 'staff', where: byEmail })
}
