'use server'

import { refresh } from 'next/cache'
import { redirect } from 'next/navigation'
import { renderSVG } from 'uqr'
import { z } from 'zod'

import { getPayloadClient } from '@/lib/payload'
import type { ActionResult } from '@/lib/production/actions'
import { inTransaction, WorkError } from '@/lib/production/lock'
import { signIn } from '@/lib/production/session'
import { clientFingerprint, rateLimit } from '@/lib/rateLimit'

import { logEvent } from './log'
import { changeOwnerPassword, confirmTwoFactor, disableTwoFactor, ownerSignIn, ownerSignOut, startTwoFactor } from './owner'
import { MIN_OWNER_PASSWORD } from './password'
import { isSetupOpen, setupMarker } from './setup'

export type LoginState = { message: string; needsCode?: boolean } | null

/** Jedno okno logowania: pracownik wpisuje nazwę użytkownika, właściciel e-mail (po nim rozpoznajemy konto). */
export async function login(username: unknown, password: unknown, code: unknown): Promise<LoginState> {
  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) return { message: 'Wpisz login i hasło.' }
  const name = username.trim().slice(0, 200)
  if (name.includes('@')) {
    const result = await ownerSignIn(name, password.slice(0, 200), typeof code === 'string' && code.trim() ? code.trim().slice(0, 20) : undefined)
    if (!result.ok) return { message: result.message, needsCode: result.needsCode }
    redirect('/praca/pulpit')
  }
  const message = await signIn(name, password.slice(0, 200))
  if (message) return { message }
  redirect('/praca')
}

export async function ownerLogout(): Promise<void> {
  await ownerSignOut()
  redirect('/praca/logowanie')
}

const setupSchema = z.object({
  token: z.string().min(20).max(200),
  email: z.email('Wpisz poprawny adres e-mail.').max(200),
  password: z.string().min(MIN_OWNER_PASSWORD, `Hasło musi mieć co najmniej ${MIN_OWNER_PASSWORD} znaków.`).max(200),
  repeat: z.string().max(200),
})

/** Zakłada konto właściciela z jednorazowego linku albo ustawia nowe hasło kontu z tym adresem. */
export async function createOwner(_previous: { message: string } | null, form: FormData): Promise<{ message: string } | null> {
  if (!rateLimit(`start:${await clientFingerprint()}`, 10, 10 * 60_000)) return { message: 'Za dużo prób. Odczekaj 10 minut.' }
  const parsed = setupSchema.safeParse(Object.fromEntries(form))
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? 'Sprawdź wpisane dane.' }
  const { token, password, repeat } = parsed.data
  const email = parsed.data.email.trim().toLowerCase()
  if (password !== repeat) return { message: 'Hasła różnią się od siebie. Wpisz je jeszcze raz.' }
  if (password.toLowerCase().includes(email.split('@')[0] ?? email)) return { message: 'Hasło nie może zawierać Twojego adresu e-mail.' }

  const payload = await getPayloadClient()
  try {
    await inTransaction(payload, async (req, lock) => {
      await lock('konto-wlasciciela')
      if (!(await isSetupOpen(payload, token))) throw new WorkError('Ten link został już użyty albo wygasł. Poproś o nowy.')
      const found = await payload.find({ collection: 'users', where: { email: { equals: email } }, limit: 1, depth: 0, req })
      if (found.docs[0]) await payload.update({ collection: 'users', id: found.docs[0].id, data: { password, sessions: [], loginAttempts: 0, lockUntil: null }, depth: 0, req })
      else await payload.create({ collection: 'users', data: { email, password, name: 'Właściciel' }, depth: 0, req })
      await payload.create({ collection: 'counters', data: { key: setupMarker(), value: 1 }, depth: 0, req })
    })
  } catch (error) {
    if (error instanceof WorkError) return { message: error.message }
    payload.logger.error({ err: error }, 'Błąd zakładania konta właściciela')
    return { message: 'Nie udało się zapisać. Spróbuj ponownie za chwilę.' }
  }
  await logEvent(payload, { who: 'Właściciel', what: 'Ustawiono konto z jednorazowego linku', kind: 'security' })
  const result = await ownerSignIn(email, password)
  redirect(result.ok ? '/praca/pulpit' : '/praca/logowanie')
}

export type TwoFactorSetup = { ok: true; svg: string; key: string; url: string } | { ok: false; message: string }

export async function beginTwoFactor(): Promise<TwoFactorSetup> {
  const start = await startTwoFactor()
  if (!start) return { ok: false, message: 'Odśwież stronę i spróbuj ponownie.' }
  return { ok: true, svg: renderSVG(start.url, { border: 2, ecc: 'M' }), key: start.secret.replace(/(.{4})(?=.)/g, '$1 '), url: start.url }
}

const codeOf = (code: unknown) => (typeof code === 'string' ? code.trim().slice(0, 20) : '')

export async function enableTwoFactor(code: unknown): Promise<{ ok: true; recovery: string[] } | { ok: false; message: string }> {
  return confirmTwoFactor(codeOf(code))
}

export async function turnOffTwoFactor(code: unknown): Promise<ActionResult> {
  const result = await disableTwoFactor(codeOf(code))
  if (!result.ok) return result
  refresh()
  return { ok: true, message: 'Logowanie dwustopniowe wyłączone.' }
}

export async function changePassword(current: unknown, next: unknown): Promise<ActionResult> {
  if (typeof current !== 'string' || typeof next !== 'string' || !current) return { ok: false, message: 'Wpisz obecne i nowe hasło.' }
  if (next.length < MIN_OWNER_PASSWORD) return { ok: false, message: `Nowe hasło musi mieć co najmniej ${MIN_OWNER_PASSWORD} znaków.` }
  const result = await changeOwnerPassword(current.slice(0, 200), next.slice(0, 200))
  if (!result.ok) return result
  refresh()
  return { ok: true, message: 'Hasło zmienione. Inne urządzenia zostały wylogowane.' }
}
