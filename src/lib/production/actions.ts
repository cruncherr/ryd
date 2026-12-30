'use server'

import { refresh } from 'next/cache'
import { redirect } from 'next/navigation'
import type { PayloadRequest } from 'payload'
import { z } from 'zod'

import { formatPieces } from '@/lib/production/format'
import { getPayloadClient } from '@/lib/payload'
import type { WorkDay } from '@/payload-types'

import { doneKey, loadDone, loadWorkCards, relId, WORK_STATUSES } from './board'
import { EDIT_WINDOW_DAYS, isEditableDay } from './days'
import { inTransaction, WorkError } from './lock'
import { SEGMENT_VALUES, type Segment } from './parts'
import { isOpenDay } from './pay'
import { getEmployee, getOwner, signIn, signOut, type EmployeeViewer } from './session'

export type ActionResult = { ok: true; message?: string } | { ok: false; message: string }

const FAILED = 'Nie udało się zapisać. Sprawdź internet i spróbuj ponownie.'
const EXPIRED = 'Sesja wygasła. Zaloguj się ponownie.'
const fail = (message: string): ActionResult => ({ ok: false, message })

export async function login(_previous: { message: string } | null, form: FormData): Promise<{ message: string } | null> {
  const username = String(form.get('username') ?? '').trim()
  const password = String(form.get('password') ?? '')
  if (!username || !password) return { message: 'Wpisz nazwę użytkownika i hasło.' }
  const message = await signIn(username.slice(0, 200), password.slice(0, 200))
  if (message) return { message }
  redirect('/praca')
}

export async function logout(): Promise<void> {
  await signOut()
  redirect('/praca/logowanie')
}

type DayChange = Partial<Pick<WorkDay, 'start' | 'end' | 'breakMinutes' | 'entries' | 'extras' | 'workerNote' | 'status'>>
type Context = { req: PayloadRequest; lock: (name: string) => Promise<void>; employee: EmployeeViewer; day: WorkDay | null }

/** Wspólna droga każdej zmiany dnia: kto, jaki dzień, czy wolno, a potem jeden zapis. */
async function changeDay(date: unknown, change: (context: Context) => Promise<DayChange>, closedToo = false): Promise<ActionResult> {
  const employee = await getEmployee()
  if (!employee) return fail(EXPIRED)
  if (typeof date !== 'string' || !isEditableDay(date)) return fail(`Możesz uzupełniać dzisiejszy dzień i ${EDIT_WINDOW_DAYS} dni wstecz.`)
  const payload = await getPayloadClient()
  try {
    await inTransaction(payload, async (req, lock) => {
      await lock(`dzien:${employee.id}:${date}`)
      const found = await payload.find({
        collection: 'work-days',
        where: { and: [{ employee: { equals: employee.id } }, { date: { equals: date } }] },
        depth: 0,
        limit: 1,
        req,
      })
      const day = found.docs[0] ?? null
      if (!closedToo && !isOpenDay(day?.status)) throw new WorkError('Ten dzień jest już wysłany. Cofnij wysłanie, żeby go zmienić.')
      const data = await change({ req, lock, employee, day })
      if (day) await payload.update({ collection: 'work-days', id: day.id, data, depth: 0, req })
      else await payload.create({ collection: 'work-days', data: { status: 'draft', ...data, employee: employee.id, date }, depth: 0, req })
    })
  } catch (error) {
    if (error instanceof WorkError) return fail(error.message)
    payload.logger.error({ err: error }, 'Błąd zapisu dnia pracy')
    return fail(FAILED)
  }
  refresh()
  return { ok: true }
}

/** Pilnuje, żeby elementów z zamówienia nie wpisać więcej, niż jest do zrobienia. */
async function checkLimit(
  { req, lock }: Context,
  target: { orderId: number; itemId: string; cardProductId: number | null; partId: string; perPiece: number; segment: Segment; add: number },
): Promise<string> {
  await lock(`zamowienie:${target.orderId}`)
  const order = await req.payload.findByID({
    collection: 'orders',
    id: target.orderId,
    depth: 0,
    disableErrors: true,
    select: { status: true, items: true, orderNumber: true },
    req,
  })
  const item = order?.items?.find((row) => row.id === target.itemId)
  if (!order || !item || relId(item.product) !== target.cardProductId) throw new WorkError('Nie ma już tej pozycji w zamówieniu. Odśwież stronę.')
  if (!WORK_STATUSES.includes(order.status)) throw new WorkError('To zamówienie nie jest już w produkcji.')
  const done = (await loadDone(req.payload, [target.orderId], req)).get(doneKey(target.orderId, target.itemId, target.partId, target.segment)) ?? 0
  const left = item.quantity * target.perPiece - done
  if (target.add > left) throw new WorkError(left > 0 ? `Do zrobienia zostało: ${left}. Zmniejsz liczbę sztuk.` : 'Ten element jest już wpisany w całości.')
  return order.orderNumber ?? `#${target.orderId}`
}

const entrySchema = z.object({
  cardId: z.number().int().positive(),
  partId: z.string().min(1).max(64),
  segment: z.enum(SEGMENT_VALUES as [Segment, ...Segment[]]),
  quantity: z.number().int().min(1).max(200),
  orderId: z.number().int().positive().nullish(),
  itemId: z.string().min(1).max(64).nullish(),
})

export async function addEntry(date: unknown, input: unknown): Promise<ActionResult> {
  const parsed = entrySchema.safeParse(input)
  if (!parsed.success) return fail('Wybierz element i liczbę sztuk.')
  const { cardId, partId, segment, quantity, orderId, itemId } = parsed.data
  const result = await changeDay(date, async (context) => {
    const { employee, day, req } = context
    if (!employee.segments.includes(segment)) throw new WorkError('Ten dział nie jest przypisany do Twojego konta.')
    const card = (await loadWorkCards(req.payload, [cardId], req))[0]
    const part = card?.parts.find((item) => item.id === partId)
    if (!card || !part || !part.segments.includes(segment)) throw new WorkError('Tego elementu nie ma już na karcie. Odśwież stronę.')

    const orderNumber =
      orderId && itemId
        ? await checkLimit(context, { orderId, itemId, cardProductId: card.productId, partId, perPiece: part.quantity, segment, add: quantity })
        : null

    const entries = [...(day?.entries ?? [])]
    const same = entries.findIndex(
      (entry) =>
        entry.partId === partId &&
        entry.segment === segment &&
        relId(entry.card) === cardId &&
        relId(entry.shopOrder) === (orderNumber ? orderId : null) &&
        (entry.orderItem ?? null) === (orderNumber ? itemId : null) &&
        (entry.rate ?? null) === part.rates[segment],
    )
    const existing = entries[same]
    if (existing) {
      if (existing.quantity + quantity > 200) throw new WorkError('To za dużo sztuk na jeden dzień. Sprawdź liczbę.')
      entries[same] = { ...existing, quantity: existing.quantity + quantity }
    } else {
      if (entries.length >= 100) throw new WorkError('W jednym dniu zmieści się najwyżej 100 pozycji.')
      entries.push({
        partName: part.name,
        productTitle: card.title,
        segment,
        quantity,
        card: cardId,
        partId,
        ...(orderNumber ? { shopOrder: orderId, orderItem: itemId, orderNumber } : {}),
      })
    }
    return { entries }
  })
  return result.ok ? { ok: true, message: `Zapisano ${formatPieces(quantity)}.` } : result
}

/** Zmiana liczby sztuk; zero usuwa pozycję. */
export async function setEntryQuantity(date: unknown, entryId: unknown, quantity: unknown): Promise<ActionResult> {
  const amount = z.number().int().min(0).max(200).safeParse(quantity)
  if (!amount.success || typeof entryId !== 'string') return fail('Podaj liczbę sztuk od 0 do 200.')
  return changeDay(date, async (context) => {
    const entries = context.day?.entries ?? []
    const entry = entries.find((row) => row.id === entryId)
    if (!entry) throw new WorkError('Nie ma już tej pozycji. Odśwież stronę.')
    if (amount.data === 0) return { entries: entries.filter((row) => row.id !== entryId) }
    const orderId = relId(entry.shopOrder)
    if (amount.data > entry.quantity && orderId && entry.orderItem && entry.partId) {
      const card = (await loadWorkCards(context.req.payload, [relId(entry.card) ?? 0], context.req))[0]
      const part = card?.parts.find((row) => row.id === entry.partId)
      if (!card || !part) throw new WorkError('Tego elementu nie ma już na karcie. Porozmawiaj z właścicielem.')
      await checkLimit(context, {
        orderId,
        itemId: entry.orderItem,
        cardProductId: card.productId,
        partId: part.id,
        perPiece: part.quantity,
        segment: entry.segment,
        add: amount.data - entry.quantity,
      })
    }
    return { entries: entries.map((row) => (row.id === entryId ? { ...row, quantity: amount.data } : row)) }
  })
}

const extraSchema = z.object({ description: z.string().trim().min(3).max(300), minutes: z.number().int().min(0).max(1440).nullable() })

export async function addExtra(date: unknown, input: unknown): Promise<ActionResult> {
  const parsed = extraSchema.safeParse(input)
  if (!parsed.success) return fail('Napisz krótko, co zostało zrobione. Czas podaj w minutach.')
  return changeDay(date, async ({ day }) => {
    const extras = day?.extras ?? []
    if (extras.length >= 20) throw new WorkError('W jednym dniu zmieści się najwyżej 20 innych prac.')
    return { extras: [...extras, parsed.data] }
  })
}

export async function removeExtra(date: unknown, extraId: unknown): Promise<ActionResult> {
  return changeDay(date, async ({ day }) => ({ extras: (day?.extras ?? []).filter((row) => row.id !== extraId) }))
}

const time = z.union([z.literal(''), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)])
const detailsSchema = z.object({ start: time, end: time, breakMinutes: z.number().int().min(0).max(600).nullable(), workerNote: z.string().trim().max(1000) })

export async function saveDetails(date: unknown, input: unknown): Promise<ActionResult> {
  const parsed = detailsSchema.safeParse(input)
  if (!parsed.success) return fail('Sprawdź godziny, przerwę i uwagi.')
  const { start, end, breakMinutes, workerNote } = parsed.data
  return changeDay(date, async () => ({ start: start || null, end: end || null, breakMinutes, workerNote: workerNote || null }))
}

export async function submitDay(date: unknown): Promise<ActionResult> {
  const result = await changeDay(date, async ({ day }) => {
    if (!day?.entries?.length && !day?.extras?.length) throw new WorkError('Najpierw dodaj wykonany element albo inną pracę.')
    return { status: 'submitted' }
  })
  return result.ok ? { ok: true, message: 'Dzień wysłany do zatwierdzenia.' } : result
}

export async function withdrawDay(date: unknown): Promise<ActionResult> {
  return changeDay(
    date,
    async ({ day }) => {
      if (day?.status === 'approved') throw new WorkError('Ten dzień jest już zatwierdzony. O poprawkę poproś właściciela.')
      return { status: 'draft' }
    },
    true,
  )
}

/** Czynności właściciela: zatwierdzenie, odesłanie do poprawy, kwota za inną pracę. */
async function review(dayId: unknown, change: (day: WorkDay) => Partial<Pick<WorkDay, 'status' | 'ownerComment' | 'extras'>>): Promise<ActionResult> {
  if (!(await getOwner())) return fail(EXPIRED)
  if (typeof dayId !== 'number' || !Number.isInteger(dayId)) return fail('Nie ma takiego dnia.')
  const payload = await getPayloadClient()
  try {
    await inTransaction(payload, async (req, lock) => {
      const found = await payload.findByID({ collection: 'work-days', id: dayId, depth: 0, disableErrors: true, req })
      if (!found) throw new WorkError('Nie ma już tego dnia. Odśwież stronę.')
      await lock(`wyplata:${relId(found.employee)}`)
      await lock(`dzien:${relId(found.employee)}:${found.date}`)
      const day = await payload.findByID({ collection: 'work-days', id: dayId, depth: 0, req })
      await payload.update({ collection: 'work-days', id: dayId, data: change(day), depth: 0, req })
    })
  } catch (error) {
    if (error instanceof WorkError || (error instanceof Error && /^(Nie można zatwierdzić|Ten dzień jest już wypłacony)/.test(error.message))) return fail(error.message)
    payload.logger.error({ err: error }, 'Błąd zatwierdzania dnia pracy')
    return fail(FAILED)
  }
  refresh()
  return { ok: true }
}

export async function approveDay(dayId: unknown): Promise<ActionResult> {
  const result = await review(dayId, (day) => {
    if (day.status !== 'submitted') throw new WorkError('Pracownik cofnął ten dzień do edycji. Odśwież stronę.')
    return { status: 'approved', ownerComment: null }
  })
  return result.ok ? { ok: true, message: 'Dzień zatwierdzony.' } : result
}

export async function returnDay(dayId: unknown, comment: unknown): Promise<ActionResult> {
  const text = typeof comment === 'string' ? comment.trim().slice(0, 1000) : ''
  if (text.length < 3) return fail('Napisz pracownikowi, co poprawić.')
  const result = await review(dayId, () => ({ status: 'returned', ownerComment: text }))
  return result.ok ? { ok: true, message: 'Odesłano do poprawy.' } : result
}

export async function setExtraAmount(dayId: unknown, extraId: unknown, amount: unknown): Promise<ActionResult> {
  const parsed = z.number().min(0).max(100_000).safeParse(amount)
  if (!parsed.success) return fail('Podaj kwotę w złotych.')
  return review(dayId, (day) => {
    if (day.status === 'approved') throw new WorkError('Ten dzień jest już zatwierdzony.')
    return { extras: (day.extras ?? []).map((row) => (row.id === extraId ? { ...row, amount: Math.round(parsed.data * 100) / 100 } : row)) }
  })
}
