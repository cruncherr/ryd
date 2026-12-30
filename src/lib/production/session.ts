import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createLocalReq, logoutOperation, type Payload } from 'payload'
import { cache } from 'react'

import { getPayloadClient } from '@/lib/payload'
import { clientFingerprint, rateLimit } from '@/lib/rateLimit'
import { getSiteUrl } from '@/lib/site'

import type { Segment } from './parts'

/**
 * Logowanie pracowników. Ciasteczko działa tylko pod /praca i jest zaszyfrowane, więc nawet wyjęte
 * z przeglądarki nie otworzy API panelu sklepu. Właściciel wchodzi tu ze swoim kontem z panelu.
 */
const COOKIE = 'veluro-praca'
const MAX_AGE = 60 * 60 * 24 * 14

export type EmployeeViewer = { role: 'employee'; id: number; name: string; segments: Segment[]; token: string }
export type OwnerViewer = { role: 'owner'; id: number; name: string; token: string }
export type Viewer = EmployeeViewer | OwnerViewer

async function userFrom(payload: Payload, token: string) {
  const { user } = await payload.auth({ headers: new Headers({ Authorization: `JWT ${token}` }) })
  return user
}

export const getEmployee = cache(async (): Promise<EmployeeViewer | null> => {
  const value = (await cookies()).get(COOKIE)?.value
  if (!value) return null
  const payload = await getPayloadClient()
  try {
    const token = payload.decrypt(value)
    const user = await userFrom(payload, token)
    if (user?.collection !== 'employees' || user.active === false) return null
    return { role: 'employee', id: user.id, name: user.name, segments: user.segments, token }
  } catch {
    return null
  }
})

export const getOwner = cache(async (): Promise<OwnerViewer | null> => {
  const payload = await getPayloadClient()
  const token = (await cookies()).get(`${payload.config.cookiePrefix}-token`)?.value
  if (!token) return null
  try {
    const user = await userFrom(payload, token)
    if (user?.collection !== 'users') return null
    return { role: 'owner', id: user.id, name: user.name || 'Właściciel', token }
  } catch {
    return null
  }
})

/** Pracownik ma pierwszeństwo: na wspólnym telefonie widać wtedy dokładnie to, co widzi on. */
export const getViewer = cache(async (): Promise<Viewer | null> => (await getEmployee()) ?? (await getOwner()))

export async function requireViewer(): Promise<Viewer> {
  return (await getViewer()) ?? redirect('/praca/logowanie')
}

export async function requireEmployee(): Promise<EmployeeViewer> {
  const viewer = await requireViewer()
  return viewer.role === 'employee' ? viewer : redirect('/praca/zatwierdzanie')
}

export async function requireOwner(): Promise<OwnerViewer> {
  const viewer = await requireViewer()
  return viewer.role === 'owner' ? viewer : redirect('/praca')
}

const cookieOptions = () => ({ httpOnly: true, sameSite: 'lax' as const, path: '/praca', secure: getSiteUrl().startsWith('https://') })

/** Zwraca komunikat błędu albo `null`, gdy logowanie się powiodło. */
export async function signIn(username: string, password: string): Promise<string | null> {
  if (!rateLimit(`praca:${await clientFingerprint()}`, 20, 10 * 60_000)) return 'Za dużo prób logowania. Odczekaj 10 minut i spróbuj ponownie.'
  const payload = await getPayloadClient()
  try {
    const { token } = await payload.login({ collection: 'employees', data: { username, password } })
    if (!token) return 'Nie udało się zalogować. Spróbuj ponownie za chwilę.'
    ;(await cookies()).set(COOKIE, payload.encrypt(token), { ...cookieOptions(), maxAge: MAX_AGE })
    return null
  } catch (error) {
    // Po kodzie, nie po klasie: w zbudowanej aplikacji Payload bywa wczytany dwa razy i „instanceof” nie rozpoznaje błędu.
    const { name, status } = error as { name?: string; status?: number }
    if (name === 'AuthenticationError') return 'Nieprawidłowa nazwa użytkownika lub hasło.'
    if (status === 401) return 'Za dużo nieudanych prób. Konto odblokuje się za 10 minut.'
    if (status === 403) return 'To konto jest wyłączone. Porozmawiaj z właścicielem.'
    payload.logger.error({ err: error }, 'Błąd logowania pracownika')
    return 'Nie udało się zalogować. Spróbuj ponownie za chwilę.'
  }
}

export async function signOut(): Promise<void> {
  const employee = await getEmployee()
  if (employee) {
    const payload = await getPayloadClient()
    try {
      // Kończymy też sesję po stronie serwera — skopiowane wcześniej ciasteczko przestaje działać.
      const user = await userFrom(payload, employee.token)
      if (user) await logoutOperation({ collection: payload.collections.employees, req: await createLocalReq({ user }, payload) })
    } catch (error) {
      payload.logger.warn({ err: error }, 'Nie udało się zamknąć sesji pracownika')
    }
  }
  ;(await cookies()).set(COOKIE, '', { ...cookieOptions(), maxAge: 0 })
}
