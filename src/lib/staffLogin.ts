import { APIError } from 'better-auth/api'
import { emailOTP } from 'better-auth/plugins'
import { betterAuthPlugin } from 'payload-auth/better-auth'
import type { Config, Field } from 'payload'

import { Staff } from '../collections/Staff'

/** Minutes a login link and code stay valid (they also work only once). */
export const codeMinutes = 5
const siteUrl = process.env.SITE_URL || 'http://localhost:3000'
// Staff has only Nombre, Correo and Acceso (#113); Better Auth's own fields stay out of the forms.
const staffFields = ['name', 'email', 'access', 'deleteButton']

// Better Auth calls back outside any Payload request; a lazy import avoids a cycle with the config.
const getPayloadNow = async () => {
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('@payload-config'),
  ])
  return getPayload({ config })
}

async function sendLoginEmail({ email, otp, type }: { email: string; otp: string; type: string }) {
  // Only login codes: other code types (email change, password reset) are unused here.
  if (type !== 'sign-in') return
  const payload = await getPayloadNow()
  const [staff] = (
    await payload.find({
      collection: 'staff',
      where: { email: { equals: email } },
      limit: 1,
      depth: 0,
    })
  ).docs
  // Same answer to the screen either way, so nobody learns who is staff.
  if (!staff || staff.access === false) return
  // The code rides in the #fragment: browsers never send it to the server, a log or a Referer.
  const link = `${siteUrl}/admin/login#${new URLSearchParams({ email, code: otp })}`
  if (!process.env.RESEND_API_KEY) {
    // A login code in a production log would let anyone who reads the log in, so production sends nothing.
    if (process.env.NODE_ENV === 'production') {
      payload.logger.error(`Login email to ${email} not sent: RESEND_API_KEY is missing.`)
      return
    }
    payload.logger.info(`Dev mail to ${email}: ${link} (código: ${otp})`)
    return
  }
  const valid = `El enlace y el código sirven una sola vez y vencen en ${codeMinutes} minutos.`
  const ignore = 'Si usted no pidió entrar, ignore este correo.'
  await payload.sendEmail({
    to: email,
    subject: 'Entrar al panel de BOTICA',
    text: `Para entrar al panel, abra este enlace:\n${link}\n\nO escriba este código: ${otp}\n\n${valid}\n${ignore}`,
    html: `<p>Para entrar al panel, <a href="${link}">abra este enlace</a>.</p><p>O escriba este código: <b style="font-size:22px;letter-spacing:4px">${otp}</b></p><p>${valid}<br>${ignore}</p>`,
  })
}

const loginOptions = betterAuthPlugin({
  users: {
    slug: 'staff',
    collectionOverrides: ({ collection }) => ({
      ...collection,
      // No roles (GLOSSARY) and no invitations: the plugin's invite button and buttons tab go, Staff.ts's own parts stay.
      admin: { ...collection.admin, components: Staff.admin?.components ?? {} },
      fields: collection.fields
        // Staff.ts comes first, so its Nombre and Correo win over the plugin's same-named fields.
        .filter(
          (f, i, all) =>
            !('name' in f) || all.findIndex((g) => 'name' in g && g.name === f.name) === i,
        )
        .map((field): Field =>
          'name' in field && !staffFields.includes(field.name)
            ? // Hidden and never required, so adding a person asks only for Nombre and Correo.
              // Only Better Auth writes them (Local API), so nobody can give themselves the plugin's admin role.
              ({
                ...field,
                required: false,
                access: { create: () => false, update: () => false },
                admin: { ...field.admin, hidden: true },
              } as Field)
            : field,
        ),
    }),
  },
  betterAuthOptions: {
    baseURL: siteUrl,
    // shortcut: shares Payload's secret, so changing PAYLOAD_SECRET also logs everyone out; give Better Auth its own if that bites.
    secret: process.env.PAYLOAD_SECRET,
    emailAndPassword: { enabled: false },
    // A working day, never extended, so a shared computer doesn't stay logged in overnight (ADR 0009).
    session: { expiresIn: 12 * 60 * 60, disableSessionRefresh: true },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const payload = await getPayloadNow()
            const staff = await payload.findByID({
              collection: 'staff',
              id: session.userId,
              depth: 0,
            })
            if (staff.access === false)
              throw new APIError('FORBIDDEN', {
                code: 'ACCESS_OFF',
                message: 'Esta cuenta no tiene acceso al panel.',
              })
          },
        },
      },
    },
    plugins: [
      emailOTP({
        disableSignUp: true,
        expiresIn: codeMinutes * 60,
        storeOTP: 'hashed',
        sendVerificationOTP: sendLoginEmail,
      }),
    ],
  },
})

/** Staff log in with an emailed link or code (ADR 0009), on our own login screen (#103). */
export const staffLogin = (config: Config): Config => {
  const withLogin = loginOptions(config)
  const views = withLogin.admin!.components!.views!
  views.adminLogin!.Component = '/components/admin/Login#Login'
  // Password screens and the invite-only sign-up have no place in an email login.
  delete views.adminSignup
  delete views.forgotPassword
  delete views.resetPassword
  return withLogin
}
