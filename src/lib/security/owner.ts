import { createHash } from 'crypto'
import { cookies } from 'next/headers'
import { createLocalReq, logoutOperation, type Payload } from 'payload'

import { getPayloadClient } from '@/lib/payload'
import { inTransaction } from '@/lib/production/lock'
import { getOwner } from '@/lib/production/session'
import { clientFingerprint, rateLimit } from '@/lib/rateLimit'
import { getSiteUrl } from '@/lib/site'
import type { User } from '@/payload-types'

import { logEvent } from './log'
import { matchCode, newRecoveryCodes, newSecret, otpAuthUrl } from './totp'

/**
 * Konto właściciela: logowanie z kodem z telefonu, włączanie drugiego stopnia i zmiana hasła.
 * Sekret leży w bazie zaszyfrowany, a kody zapasowe tylko jako skróty.
 */
const MAX_CODE_FAILS = 5
const CODE_LOCK_MS = 15 * 60 * 1000
const SESSION_SECONDS = 60 * 60 * 8

export type OwnerSignIn = { ok: true } | { ok: false; message: string; needsCode?: boolean }

const WRONG = 'Nieprawidłowy e-mail lub hasło.'
const hash = (payload: Payload, code: string) => createHash('sha256').update(`${payload.secret}:${code}`).digest('hex')
const cleanRecovery = (code: string) => code.toLowerCase().replace(/[^a-z0-9]/g, '')

const readUser = (payload: Payload, id: number) => payload.findByID({ collection: 'users', id, depth: 0, showHiddenFields: true })

type CodeCheck = { ok: true; recovery: boolean } | { ok: false; message: string }

/** Sprawdza kod z aplikacji albo zapasowy. Każdy kod działa raz, a po kilku pomyłkach konto czeka 15 minut. */
async function spendCode(payload: Payload, userId: number, code: string): Promise<CodeCheck> {
  return inTransaction(payload, async (req, lock) => {
    await lock(`kod:${userId}`)
    const user = await payload.findByID({ collection: 'users', id: userId, depth: 0, showHiddenFields: true, req })
    const save = (data: Partial<User>) => payload.update({ collection: 'users', id: userId, data, depth: 0, req })
    if (user.codeLockedUntil && new Date(user.codeLockedUntil) > new Date()) return { ok: false, message: 'Za dużo błędnych kodów. Odczekaj 15 minut.' }

    if (user.totpSecret) {
      const step = matchCode(payload.decrypt(user.totpSecret), code, user.totpLastStep ?? 0)
      if (step !== null) {
        await save({ totpLastStep: step, codeFails: 0, codeLockedUntil: null })
        return { ok: true, recovery: false }
      }
    }
    const codes = Array.isArray(user.recoveryCodes) ? (user.recoveryCodes as string[]) : []
    const used = hash(payload, cleanRecovery(code))
    if (cleanRecovery(code).length === 8 && codes.includes(used)) {
      await save({ recoveryCodes: codes.filter((item) => item !== used), codeFails: 0, codeLockedUntil: null })
      return { ok: true, recovery: true }
    }
    const fails = (user.codeFails ?? 0) + 1
    await save(fails >= MAX_CODE_FAILS ? { codeFails: 0, codeLockedUntil: new Date(Date.now() + CODE_LOCK_MS).toISOString() } : { codeFails: fails })
    return { ok: false, message: 'Kod się nie zgadza. Wpisz najnowszy kod z aplikacji.' }
  })
}

type LoginError = { name?: string; status?: number; data?: { twoFactor?: boolean; passwordOk?: boolean } }

export async function ownerSignIn(email: string, password: string, code?: string): Promise<OwnerSignIn> {
  if (!rateLimit(`praca:${await clientFingerprint()}`, 20, 10 * 60_000)) return { ok: false, message: 'Za dużo prób logowania. Odczekaj 10 minut i spróbuj ponownie.' }
  const payload = await getPayloadClient()
  const attempt = (context: Record<string, unknown> = {}) => payload.login({ collection: 'users', data: { email, password }, context })
  try {
    let token: string | undefined
    try {
      token = (await attempt()).token
    } catch (error) {
      if (!(error as LoginError).data?.twoFactor) throw error
      // Hasło się zgadza, brakuje kodu.
      if (!code) return { ok: false, message: '', needsCode: true }
      const found = await payload.find({ collection: 'users', where: { email: { equals: email.trim().toLowerCase() } }, limit: 1, depth: 0 })
      const user = found.docs[0]
      if (!user) return { ok: false, message: WRONG }
      const check = await spendCode(payload, user.id, code)
      if (!check.ok) {
        await logEvent(payload, { who: user.name || user.email, what: 'Błędny kod przy logowaniu', kind: 'security' })
        return { ok: false, message: check.message, needsCode: true }
      }
      if (check.recovery) await logEvent(payload, { who: user.name || user.email, what: 'Logowanie kodem zapasowym', kind: 'security' })
      token = (await attempt({ secondFactor: user.id })).token
    }
    if (!token) return { ok: false, message: 'Nie udało się zalogować. Spróbuj ponownie za chwilę.' }
    ;(await cookies()).set(`${payload.config.cookiePrefix}-token`, token, { httpOnly: true, sameSite: 'lax', path: '/', secure: getSiteUrl().startsWith('https://'), maxAge: SESSION_SECONDS })
    return { ok: true }
  } catch (error) {
    const { name, status } = error as LoginError
    if (name === 'AuthenticationError') return { ok: false, message: WRONG }
    if (status === 401) return { ok: false, message: 'Za dużo nieudanych prób. Konto odblokuje się za 10 minut.' }
    payload.logger.error({ err: error }, 'Błąd logowania właściciela')
    return { ok: false, message: 'Nie udało się zalogować. Spróbuj ponownie za chwilę.' }
  }
}

export async function ownerSignOut(): Promise<void> {
  const payload = await getPayloadClient()
  const name = `${payload.config.cookiePrefix}-token`
  const store = await cookies()
  const token = store.get(name)?.value
  if (token) {
    try {
      const { user } = await payload.auth({ headers: new Headers({ Authorization: `JWT ${token}` }) })
      if (user?.collection === 'users') await logoutOperation({ collection: payload.collections.users, req: await createLocalReq({ user }, payload) })
    } catch (error) {
      payload.logger.warn({ err: error }, 'Nie udało się zamknąć sesji właściciela')
    }
  }
  store.delete({ name, path: '/' })
}

export type TwoFactorStart = { secret: string; url: string }

/** Nowy sekret do dodania w aplikacji. Zaczyna działać dopiero po wpisaniu pierwszego kodu. */
export async function startTwoFactor(): Promise<TwoFactorStart | null> {
  const owner = await getOwner()
  if (!owner) return null
  const payload = await getPayloadClient()
  const user = await readUser(payload, owner.id)
  if (user.twoFactor) return null
  const secret = newSecret()
  await payload.update({ collection: 'users', id: owner.id, data: { totpSecret: payload.encrypt(secret), totpLastStep: 0 }, depth: 0 })
  return { secret, url: otpAuthUrl(secret, user.email, 'VELURO') }
}

export async function confirmTwoFactor(code: string): Promise<{ ok: true; recovery: string[] } | { ok: false; message: string }> {
  const owner = await getOwner()
  if (!owner) return { ok: false, message: 'Sesja wygasła. Zaloguj się ponownie.' }
  const payload = await getPayloadClient()
  const user = await readUser(payload, owner.id)
  if (user.twoFactor || !user.totpSecret) return { ok: false, message: 'Odśwież stronę i zacznij od nowa.' }
  const check = await spendCode(payload, owner.id, code)
  if (!check.ok) return check
  const recovery = newRecoveryCodes()
  await payload.update({ collection: 'users', id: owner.id, data: { twoFactor: true, recoveryCodes: recovery.map((item) => hash(payload, cleanRecovery(item))) }, depth: 0 })
  await logEvent(payload, { who: owner.name, what: 'Włączono logowanie dwustopniowe', kind: 'security' })
  return { ok: true, recovery }
}

export async function disableTwoFactor(code: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const owner = await getOwner()
  if (!owner) return { ok: false, message: 'Sesja wygasła. Zaloguj się ponownie.' }
  const payload = await getPayloadClient()
  const check = await spendCode(payload, owner.id, code)
  if (!check.ok) return check
  await payload.update({ collection: 'users', id: owner.id, data: { twoFactor: false, totpSecret: null, totpLastStep: 0, recoveryCodes: null }, depth: 0 })
  await logEvent(payload, { who: owner.name, what: 'Wyłączono logowanie dwustopniowe', kind: 'security' })
  return { ok: true }
}

/** Zmiana hasła wylogowuje wszystkie urządzenia; to, na którym jesteś, loguje się od razu ponownie. */
export async function changeOwnerPassword(currentPassword: string, password: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const owner = await getOwner()
  if (!owner) return { ok: false, message: 'Sesja wygasła. Zaloguj się ponownie.' }
  const payload = await getPayloadClient()
  const user = await readUser(payload, owner.id)
  try {
    await payload.login({ collection: 'users', data: { email: user.email, password: currentPassword }, context: { passwordCheck: true } })
  } catch (error) {
    if (!(error as LoginError).data?.passwordOk) return { ok: false, message: (error as LoginError).status === 401 && (error as LoginError).name !== 'AuthenticationError' ? 'Za dużo nieudanych prób. Odczekaj 10 minut.' : 'Obecne hasło się nie zgadza.' }
  }
  await payload.update({ collection: 'users', id: owner.id, data: { password, sessions: [] }, depth: 0 })
  await logEvent(payload, { who: owner.name, what: 'Zmieniono hasło', kind: 'security' })
  const { token } = await payload.login({ collection: 'users', data: { email: user.email, password }, context: { secondFactor: owner.id } })
  if (token) (await cookies()).set(`${payload.config.cookiePrefix}-token`, token, { httpOnly: true, sameSite: 'lax', path: '/', secure: getSiteUrl().startsWith('https://'), maxAge: SESSION_SECONDS })
  return { ok: true }
}
