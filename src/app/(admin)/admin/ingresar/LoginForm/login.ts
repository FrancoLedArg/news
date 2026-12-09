import { authClient } from '@/lib/auth/client'

/** Better Auth's refusal → the line staff see; `otherwise` for any other failure. */
export function refusal(status: number, otherwise: string) {
  // A blocked account (the admin plugin's ban).
  if (status === 403) return 'Esta cuenta no tiene acceso al panel.'
  // Better Auth allows 3 codes a minute.
  if (status === 429) return 'Demasiados intentos. Espere un minuto.'
  return otherwise
}

/** Emails a login code (ADR 0017). Resolves to the refusal's message, or nothing once sent. */
export async function sendCode(email: string) {
  const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' })
  return error && refusal(error.status, 'No se pudo enviar. Revise el correo e intente de nuevo.')
}

/** Logs in with the emailed code. Resolves to the refusal's message, or nothing once logged in. */
export async function signIn(email: string, code: string) {
  const { error } = await authClient.signIn.emailOtp({ email, otp: code })
  return error && refusal(error.status, 'El código no sirve o ya venció. Pida otro.')
}
