'use server'

import { randomInt } from 'crypto'
import { refresh } from 'next/cache'
import type { Payload } from 'payload'
import { z } from 'zod'

import { atNoon, dateText } from '@/lib/office/dates'
import { getPayloadClient } from '@/lib/payload'
import { logEvent } from '@/lib/security/log'
import { slugify } from '@/lib/slugify'

import type { ActionResult } from './actions'
import { relId } from './board'
import { isDay, today } from './days'
import { inTransaction, WorkError } from './lock'
import { parsePeople } from './people'
import { loadSchedule } from './schedule'
import { getOwner, getViewer } from './session'

const EXPIRED: ActionResult = { ok: false, message: 'Sesja wygasła. Zaloguj się ponownie.' }
const RELOAD: ActionResult = { ok: false, message: 'Coś się w międzyczasie zmieniło. Odśwież stronę.' }
const isId = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0
const isStage = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 64

async function saveStep(payload: Payload, order: number, stage: string, data: { doneOn?: string | null; doneBy?: string | null; employee?: number | null }): Promise<void> {
  await inTransaction(payload, async (req, lock) => {
    await lock(`etap:${order}:${stage}`)
    const found = await payload.find({ collection: 'plan-steps', where: { and: [{ order: { equals: order } }, { stage: { equals: stage } }] }, depth: 0, limit: 1, req })
    if (found.docs[0]) await payload.update({ collection: 'plan-steps', id: found.docs[0].id, data, depth: 0, req })
    else await payload.create({ collection: 'plan-steps', data: { order, stage, ...data }, depth: 0, req })
  })
}

/** „Zrobione” przy etapie. Pracownik odhacza tylko swoje zadania, właściciel każde. */
export async function finishStage(orderId: unknown, stageId: unknown): Promise<ActionResult> {
  const viewer = await getViewer()
  if (!viewer) return EXPIRED
  if (!isId(orderId) || !isStage(stageId)) return RELOAD
  const payload = await getPayloadClient()
  try {
    const { plan } = await loadSchedule(payload)
    const task = plan.tasks.find((item) => item.order.id === orderId && item.stage.id === stageId)
    if (!task || task.done) return RELOAD
    if (viewer.role === 'employee' && task.person?.id !== viewer.id) return { ok: false, message: 'To zadanie jest teraz przydzielone innej osobie.' }
    await saveStep(payload, orderId, stageId, { doneOn: today(), doneBy: viewer.name, employee: viewer.role === 'employee' ? viewer.id : (task.person?.id ?? null) })
  } catch (error) {
    payload.logger.error({ err: error }, 'Błąd odhaczania etapu')
    return { ok: false, message: 'Nie udało się zapisać. Spróbuj ponownie.' }
  }
  refresh()
  return { ok: true, message: 'Zapisane. Plan przeliczył się sam.' }
}

export async function reopenStage(orderId: unknown, stageId: unknown): Promise<ActionResult> {
  const viewer = await getViewer()
  if (!viewer) return EXPIRED
  if (!isId(orderId) || !isStage(stageId)) return RELOAD
  const payload = await getPayloadClient()
  try {
    const found = await payload.find({ collection: 'plan-steps', where: { and: [{ order: { equals: orderId } }, { stage: { equals: stageId } }] }, depth: 0, limit: 1 })
    const step = found.docs[0]
    if (!step?.doneOn) return RELOAD
    if (viewer.role === 'employee' && (relId(step.employee) !== viewer.id || step.doneOn !== today())) return { ok: false, message: 'Możesz cofnąć tylko własne zadanie z dzisiaj.' }
    await saveStep(payload, orderId, stageId, { doneOn: null, doneBy: null })
  } catch (error) {
    payload.logger.error({ err: error }, 'Błąd cofania etapu')
    return { ok: false, message: 'Nie udało się zapisać. Spróbuj ponownie.' }
  }
  refresh()
  return { ok: true, message: 'Etap wrócił do planu.' }
}

/** Wspólna droga zmian właściciela: sprawdzenie konta, zapis, wpis do dziennika. */
async function owned(run: (payload: Payload) => Promise<{ message: string; log?: string }>): Promise<ActionResult> {
  const owner = await getOwner()
  if (!owner) return EXPIRED
  const payload = await getPayloadClient()
  try {
    const { message, log } = await run(payload)
    if (log) await logEvent(payload, { who: owner.name, what: log, kind: 'change' })
    refresh()
    return { ok: true, message }
  } catch (error) {
    if (error instanceof WorkError) return { ok: false, message: error.message }
    payload.logger.error({ err: error }, 'Błąd zapisu w planie pracy')
    return { ok: false, message: 'Nie udało się zapisać. Spróbuj ponownie.' }
  }
}

export async function assignStage(orderId: unknown, stageId: unknown, employeeId: unknown): Promise<ActionResult> {
  if (!isId(orderId) || !isStage(stageId) || (employeeId !== null && !isId(employeeId))) return RELOAD
  return owned(async (payload) => {
    await saveStep(payload, orderId, stageId, { employee: employeeId })
    return { message: employeeId ? 'Zadanie przydzielone.' : 'Osobę wybierze plan.' }
  })
}

const absenceSchema = z
  .object({ employee: z.number().int().positive(), from: z.string().refine(isDay), to: z.string().refine(isDay), kind: z.enum(['leave', 'other']) })
  .refine(({ from, to }) => from <= to)

export async function addAbsence(input: unknown): Promise<ActionResult> {
  const parsed = absenceSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Wybierz osobę i poprawne daty. Koniec nie może być przed początkiem.' }
  const { employee, from, to, kind } = parsed.data
  return owned(async (payload) => {
    const person = await payload.findByID({ collection: 'employees', id: employee, depth: 0, disableErrors: true, select: { name: true } })
    if (!person) throw new WorkError('Nie ma już takiej osoby. Odśwież stronę.')
    await payload.create({ collection: 'absences', data: { employee, from: atNoon(from), to: atNoon(to), kind }, depth: 0 })
    return { message: 'Zapisane. Zadania przejmą inne osoby.', log: `Nieobecność: ${person.name}, ${dateText(from)}–${dateText(to)}` }
  })
}

export async function removeAbsence(id: unknown): Promise<ActionResult> {
  if (!isId(id)) return RELOAD
  return owned(async (payload) => {
    await payload.delete({ collection: 'absences', id })
    return { message: 'Usunięte.', log: 'Usunięto nieobecność' }
  })
}

// ─── Konta pracowników ──────────────────────────────────────────────────────

export type NewAccount = { name: string; username: string; password: string }
export type AccountsResult = { ok: true; accounts: NewAccount[] } | { ok: false; message: string }

/** Bez znaków, które łatwo pomylić przy przepisywaniu z kartki. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'
const newPassword = () => Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('')).join('-')

/** Zakłada konta z listy „Imię: dział, dział”. Hasła widać tylko raz, w odpowiedzi na to wywołanie. */
export async function addPeople(text: unknown): Promise<AccountsResult> {
  if (typeof text !== 'string' || text.length > 5000) return { ok: false, message: 'Wklej listę osób.' }
  const parsed = parsePeople(text)
  if (!parsed.ok) return parsed
  const accounts: NewAccount[] = []
  const result = await owned(async (payload) => {
    const existing = await payload.find({ collection: 'employees', depth: 0, pagination: false, select: { username: true } })
    const taken = new Set(existing.docs.map((employee) => employee.username))
    for (const { name, segments } of parsed.people) {
      const base = slugify(name).replaceAll('-', '.') || 'pracownik'
      let username = base
      for (let index = 2; taken.has(username); index += 1) username = `${base}${index}`
      taken.add(username)
      const password = newPassword()
      await payload.create({ collection: 'employees', data: { name, username, password, segments, active: true }, depth: 0 })
      accounts.push({ name, username, password })
    }
    return { message: 'Konta założone.', log: `Założono konta pracowników: ${accounts.length}` }
  })
  // Gdy błąd przyszedł w połowie listy, i tak oddajemy hasła do kont, które już powstały.
  if (!result.ok && accounts.length === 0) return result
  return { ok: true, accounts }
}

export async function resetEmployeePassword(id: unknown): Promise<AccountsResult> {
  if (!isId(id)) return { ok: false, message: 'Odśwież stronę i spróbuj ponownie.' }
  const accounts: NewAccount[] = []
  const result = await owned(async (payload) => {
    const password = newPassword()
    const employee = await payload.update({ collection: 'employees', id, data: { password, sessions: [], loginAttempts: 0, lockUntil: null }, depth: 0 })
    accounts.push({ name: employee.name, username: employee.username, password })
    return { message: 'Nowe hasło gotowe.', log: `Nowe hasło: ${employee.name}` }
  })
  return result.ok ? { ok: true, accounts } : result
}

export async function setEmployeeActive(id: unknown, active: unknown): Promise<ActionResult> {
  if (!isId(id) || typeof active !== 'boolean') return RELOAD
  return owned(async (payload) => {
    const employee = await payload.update({ collection: 'employees', id, data: { active, ...(active ? {} : { sessions: [] }) }, depth: 0 })
    return { message: active ? 'Konto działa.' : 'Konto wyłączone.', log: `Konto pracownika ${employee.name}: ${active ? 'włączone' : 'wyłączone'}` }
  })
}
