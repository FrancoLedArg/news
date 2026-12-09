'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

import { auth } from '@/lib/auth'
import { staffAction } from '@/lib/safeAction'

/** Salir: ends the login (nextCookies clears the cookie) and opens the login screen (#167). */
export const signOut = staffAction.metadata({ permission: {} }).action(async () => {
  await auth.api.signOut({ headers: await headers() })
  redirect('/ingresar')
})
