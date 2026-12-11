import { authClient } from '@/lib/auth/client'

/** Better Auth's refusal → the line staff see; `otherwise` for any other failure. */
export function refusal(error: { status: number; code?: string }, otherwise: string) {
  // Banned after the code was sent (the admin plugin's ban); banned staff get no code at all.
  if (error.code === 'BANNED_USER') return 'Esta cuenta no tiene acceso al panel.'
  // The code took too many wrong tries and is used up.
  if (error.code === 'TOO_MANY_ATTEMPTS') return 'Demasiados intentos. Pida otro código.'
  // Better Auth allows 3 codes a minute.
  if (error.status === 429) return 'Demasiados intentos. Espere un minuto.'
  return otherwise
}

/**
 * A Better Auth call's answer → the refusal's message, or nothing when it worked. Its client throws when the
 * request never reaches the server (offline, server down).
 */
export async function outcome(
  call: Promise<{ error: { status: number; code?: string } | null }>,
  otherwise: string,
) {
  const answer = await call.catch(() => null)
  if (!answer) return 'Sin conexión. Intente de nuevo.'
  return answer.error ? refusal(answer.error, otherwise) : undefined
}

/** Emails a login code (ADR 0017). Resolves to the refusal's message, or nothing once sent. */
export const sendCode = (email: string) =>
  outcome(
    authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' }),
    'No se pudo enviar. Revise el correo e intente de nuevo.',
  )

/** Logs in with the emailed code. Resolves to the refusal's message, or nothing once logged in. */
export const signIn = (email: string, code: string) =>
  outcome(
    authClient.signIn.emailOtp({ email, otp: code }),
    'El código no sirve o ya venció. Pida otro.',
  )
