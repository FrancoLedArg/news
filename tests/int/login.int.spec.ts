import { getPayloadAuth } from 'payload-auth/better-auth'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

// The email login (ADR 0009), through Better Auth's own server API: the same endpoints the login screen calls.
type Auth = {
  sendVerificationOTP: (a: { body: { email: string; type: 'sign-in' } }) => Promise<unknown>
  createVerificationOTP: (a: { body: { email: string; type: 'sign-in' } }) => Promise<string>
  signInEmailOTP: (a: {
    body: { email: string; otp: string }
    returnHeaders: true
  }) => Promise<{ headers: Headers }>
  getSession: (a: { headers: Headers }) => Promise<{ session: { expiresAt: Date } } | null>
}
let payload: Awaited<ReturnType<typeof getPayloadAuth>>
let auth: Auth
const staff = { name: 'Login int', email: 'int-login@example.com' }
const off = { name: 'Sin acceso int', email: 'int-login-off@example.com' }
const ours = { email: { in: [staff.email, off.email] } }
let offId: number
let staffId: number

const codeFor = (email: string) => auth.createVerificationOTP({ body: { email, type: 'sign-in' } })
// Logs in with a code and returns the session cookie, as the browser would keep it.
const signInWith = async (email: string, otp: string) => {
  const { headers } = await auth.signInEmailOTP({ body: { email, otp }, returnHeaders: true })
  return headers.get('set-cookie')!.split(';')[0]!
}
const signIn = async (email: string) => signInWith(email, await codeFor(email))
const sessionOf = (cookie: string) => auth.getSession({ headers: new Headers({ cookie }) })
// Without an email service (as here), the link and the code go to the server log.
async function devMailTo(email: string) {
  const info = vi.spyOn(payload.logger, 'info')
  await auth.sendVerificationOTP({ body: { email, type: 'sign-in' } })
  const lines = info.mock.calls.map((call) => JSON.stringify(call)).filter((l) => l.includes(email))
  info.mockRestore()
  return lines.join('\n')
}

describe('Email login', () => {
  beforeAll(async () => {
    payload = await getPayloadAuth(config)
    auth = payload.betterAuth.api as unknown as Auth
    await payload.delete({ collection: 'staff', where: ours })
    staffId = (await payload.create({ collection: 'staff', data: staff })).id
    offId = (await payload.create({ collection: 'staff', data: { ...off, access: false } })).id
  })

  afterAll(async () => {
    await payload.delete({ collection: 'staff', where: ours })
  })

  it('sends staff a login link and a 6-digit code', async () => {
    const mail = await devMailTo(staff.email)
    expect(mail).toMatch(/\/admin\/login#email=int-login%40example\.com&code=\d{6}/)
    expect(mail).toMatch(/código: \d{6}/i)
  })

  it('in production without an email service, refuses to send and never logs the code', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const logs = (['info', 'warn', 'error'] as const).map((level) =>
      vi.spyOn(payload.logger, level),
    )
    const sent = vi.spyOn(payload, 'sendEmail')
    try {
      await auth.sendVerificationOTP({ body: { email: staff.email, type: 'sign-in' } })
      const lines = JSON.stringify(logs.map((log) => log.mock.calls))
      expect(lines).toContain('RESEND_API_KEY is missing')
      expect(lines).not.toMatch(/code=|\d{6}/)
      expect(sent).not.toHaveBeenCalled()
    } finally {
      ;[...logs, sent].forEach((spy) => spy.mockRestore())
      vi.unstubAllEnvs()
    }
  })

  it('sends nothing to an address that is not staff, or to staff with Acceso off', async () => {
    expect(await devMailTo('int-stranger@example.com')).toBe('')
    expect(await devMailTo(off.email)).toBe('')
  })

  it('logs staff in with the code, once', async () => {
    const otp = await codeFor(staff.email)
    expect(await sessionOf(await signInWith(staff.email, otp))).toBeTruthy()
    await expect(signInWith(staff.email, otp)).rejects.toThrow()
  })

  it('ends the session after a working day', async () => {
    const cookie = await signIn(staff.email)
    const hours = ((await sessionOf(cookie))!.session.expiresAt.getTime() - Date.now()) / 3_600_000
    expect(hours).toBeGreaterThan(11.9)
    expect(hours).toBeLessThanOrEqual(12)
  })

  it('refuses login while Acceso is off', async () => {
    await expect(signIn(off.email)).rejects.toThrow()
  })

  it('turning Acceso off ends open sessions', async () => {
    await payload.update({ collection: 'staff', id: offId, data: { access: true } })
    const cookie = await signIn(off.email)
    expect(await sessionOf(cookie)).toBeTruthy()
    await payload.update({ collection: 'staff', id: offId, data: { access: false } })
    expect(await sessionOf(cookie)).toBeNull()
  })

  it('staff cannot give themselves the plugin’s admin role', async () => {
    await payload.update({
      collection: 'staff',
      id: staffId,
      data: { role: ['admin'] },
      overrideAccess: false,
      user: { collection: 'staff', id: staffId } as never,
    })
    expect((await payload.findByID({ collection: 'staff', id: staffId })).role).not.toContain(
      'admin',
    )
  })

  it('logs in staff whose email was typed with capitals', async () => {
    const email = 'INT-Login-Caps@Example.com'
    await payload.delete({ collection: 'staff', where: { email: { equals: email.toLowerCase() } } })
    await payload.create({ collection: 'staff', data: { name: 'Mayúsculas int', email } })
    expect(await sessionOf(await signIn(email.toLowerCase()))).toBeTruthy()
    await payload.delete({ collection: 'staff', where: { email: { equals: email.toLowerCase() } } })
  })
})
