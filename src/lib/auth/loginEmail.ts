import { Resend } from 'resend'

import { env } from '@/config/env'
import { adminUrl } from '@/utils/adminUrl'

/** Minutes a login link and code stay valid (they also work only once). */
export const codeMinutes = 5

/**
 * Sends the login link and code (ADR 0017). The caller has already checked that the address belongs to staff with
 * access: unknown and blocked addresses get no email, and the screen says the same either way.
 */
export async function sendLoginEmail(email: string, code: string) {
  // The code rides in the #fragment: browsers never send it to the server, a log or a Referer. `?enlace` tells the
  // server it's a link, so the page opens on "Ingresando…" instead of the email form.
  const link = `${adminUrl(env.SITE_URL)}/ingresar?enlace#${new URLSearchParams({ email, code })}`
  if (!env.RESEND_API_KEY) {
    // A login code in a production log would let anyone who reads the log in, so production sends nothing.
    if (env.NODE_ENV === 'production')
      return console.error(`Login email to ${email} not sent: RESEND_API_KEY is missing.`)
    return console.info(`Dev mail to ${email}: ${link} (código: ${code})`)
  }
  const valid = `El enlace y el código sirven una sola vez y vencen en ${codeMinutes} minutos.`
  const ignore = 'Si usted no pidió entrar, ignore este correo.'
  const { error } = await new Resend(env.RESEND_API_KEY).emails.send({
    from: `BOTICA <${env.EMAIL_FROM_ADDRESS}>`,
    to: email,
    subject: 'Entrar al panel de BOTICA',
    text: `Para entrar al panel, abra este enlace:\n${link}\n\nO escriba este código: ${code}\n\n${valid}\n${ignore}`,
    html: `<p>Para entrar al panel, <a href="${link}">abra este enlace</a>.</p><p>O escriba este código: <b style="font-size:22px;letter-spacing:4px">${code}</b></p><p>${valid}<br>${ignore}</p>`,
  })
  // The screen still says "Revise su correo", like for unknown addresses; the log says what failed.
  if (error) console.error(`Login email to ${email} not sent: ${error.message}`)
}
