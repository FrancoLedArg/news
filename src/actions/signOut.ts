'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

import { auth } from '@/lib/auth'

/** Salir: ends the login (nextCookies clears the cookie) and opens the login screen (#167). */
export async function signOut() {
  await auth.api.signOut({ headers: await headers() })
  redirect('/ingresar')
}
