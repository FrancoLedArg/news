import { authClient } from '@/lib/auth/client'

export function refusal(error: { status: number; code?: string }, otherwise: string) {
  // Banned after the code was sent; banned staff get no code at all.
  if (error.code === 'BANNED_USER') return 'Esta cuenta no tiene acceso al panel.'
  if (error.code === 'TOO_MANY_ATTEMPTS') return 'Demasiados intentos. Pida otro código.'
  if (error.status === 429) return 'Demasiados intentos. Espere un minuto.'
  return otherwise
}

export async function outcome(
  call: Promise<{ error: { status: number; code?: string } | null }>,
  otherwise: string,
) {
  // Better Auth's client throws when the request never reaches the server.
  const answer = await call.catch(() => null)
  if (!answer) return 'Sin conexión. Intente de nuevo.'
  return answer.error ? refusal(answer.error, otherwise) : undefined
}

export const sendCode = (email: string) =>
  outcome(
    authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' }),
    'No se pudo enviar. Revise el correo e intente de nuevo.',
  )

export const signIn = (email: string, code: string) =>
  outcome(
    authClient.signIn.emailOtp({ email, otp: code }),
    'El código no sirve o ya venció. Pida otro.',
  )
