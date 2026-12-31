'use server'

import { randomUUID } from 'crypto'
import { refresh } from 'next/cache'
import type { Payload, PayloadRequest } from 'payload'
import { z } from 'zod'

import { formatPLN, toGrosze } from '@/lib/money'
import { getPayloadClient } from '@/lib/payload'
import type { ActionResult } from '@/lib/production/actions'
import { isDay, isMonth, monthLabel, today } from '@/lib/production/days'
import { inTransaction, WorkError } from '@/lib/production/lock'
import { getOwner } from '@/lib/production/session'
import { logEvent } from '@/lib/security/log'
import { sum } from '@/lib/money'
import type { Payout } from '@/payload-types'

import { atNoon } from './dates'
import { buildInvoice, invoiceNumber, KSEF_NUMBER, missingForInvoice, needsInvoice } from './invoices'
import { ADJUSTMENTS, loadUnpaidDays, payoutTotal, toAdjustments, type AdjustmentKind } from './payouts'

const fail = (message: string): ActionResult => ({ ok: false, message })
const isId = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0

/** Wspólna droga każdej zmiany w biurze: tylko właściciel, jedna transakcja, zrozumiały komunikat. */
async function change(what: string, run: (payload: Payload, req: PayloadRequest, lock: (name: string) => Promise<void>) => Promise<string | void>): Promise<ActionResult> {
  const owner = await getOwner()
  if (!owner) return fail('Sesja wygasła. Zaloguj się ponownie.')
  const payload = await getPayloadClient()
  try {
    const message = await inTransaction(payload, (req, lock) => run(payload, req, lock))
    await logEvent(payload, { who: owner.name, what: `Biuro: ${what}`, kind: 'change' })
    refresh()
    return { ok: true, ...(message ? { message } : {}) }
  } catch (error) {
    if (error instanceof WorkError) return fail(error.message)
    payload.logger.error({ err: error }, `Błąd: ${what}`)
    return fail('Nie udało się zapisać. Spróbuj ponownie.')
  }
}

// ─── Wypłaty ────────────────────────────────────────────────────────────────

/** Wypłata osoby za miesiąc; powstaje przy pierwszym dodatku albo przy oznaczeniu jako zapłacona. */
async function payoutFor(payload: Payload, req: PayloadRequest, employeeId: number, month: string): Promise<Payout> {
  const found = await payload.find({ collection: 'payouts', where: { and: [{ employee: { equals: employeeId } }, { month: { equals: month } }] }, depth: 0, limit: 1, req })
  return found.docs[0] ?? (await payload.create({ collection: 'payouts', data: { employee: employeeId, month, status: 'draft', adjustments: [] }, depth: 0, req }))
}

const adjustmentSchema = z.object({
  kind: z.enum(ADJUSTMENTS.map(({ value }) => value) as [AdjustmentKind, ...AdjustmentKind[]]),
  amount: z.number().positive().max(1_000_000),
  note: z.string().trim().max(200),
})

export async function addAdjustment(employeeId: unknown, month: unknown, input: unknown): Promise<ActionResult> {
  const parsed = adjustmentSchema.safeParse(input)
  if (!parsed.success) return fail('Podaj kwotę większą od zera, np. 250 albo 250,50.')
  if (!isId(employeeId) || !isMonth(month)) return fail('Odśwież stronę i spróbuj ponownie.')
  return change('dodatek do wypłaty', async (payload, req, lock) => {
    await lock(`wyplata:${employeeId}`)
    const payout = await payoutFor(payload, req, employeeId, month)
    if (payout.status === 'paid') throw new WorkError('Ta wypłata jest już zapisana. Cofnij ją, żeby coś zmienić.')
    const row = { id: randomUUID(), kind: parsed.data.kind, amount: Math.round(parsed.data.amount * 100) / 100, note: parsed.data.note || null }
    await payload.update({ collection: 'payouts', id: payout.id, data: { adjustments: [...(payout.adjustments ?? []), row] }, depth: 0, req })
  })
}

export async function removeAdjustment(payoutId: unknown, rowId: unknown): Promise<ActionResult> {
  if (!isId(payoutId)) return fail('Odśwież stronę i spróbuj ponownie.')
  return change('usunięcie dodatku', async (payload, req) => {
    const payout = await payload.findByID({ collection: 'payouts', id: payoutId, depth: 0, disableErrors: true, req })
    if (!payout || payout.status === 'paid') throw new WorkError('Ta wypłata jest już zapisana. Odśwież stronę.')
    await payload.update({ collection: 'payouts', id: payoutId, data: { adjustments: (payout.adjustments ?? []).filter((row) => row.id !== rowId) }, depth: 0, req })
  })
}

/** Zapisuje wypłatę i zamyka dni, które obejmuje. `expected` to kwota z ekranu — gdy coś się w międzyczasie zmieniło, nic nie zapisujemy. */
export async function markPaid(employeeId: unknown, month: unknown, expected: unknown): Promise<ActionResult> {
  if (!isId(employeeId) || !isMonth(month) || typeof expected !== 'number') return fail('Odśwież stronę i spróbuj ponownie.')
  if (month > today().slice(0, 7)) return fail('Ten miesiąc jeszcze się nie zaczął.')
  return change('zapis wypłaty', async (payload, req, lock) => {
    await lock(`wyplata:${employeeId}`)
    const payout = await payoutFor(payload, req, employeeId, month)
    if (payout.status === 'paid') throw new WorkError('Ta wypłata jest już zapisana. Odśwież stronę.')
    const days = (await loadUnpaidDays(payload, month, employeeId, req)).filter((day) => day.status === 'approved')
    const base = sum(days.map((day) => day.total ?? 0))
    const total = payoutTotal(base, toAdjustments(payout))
    if (toGrosze(total) !== toGrosze(expected)) throw new WorkError(`Kwota zmieniła się na ${formatPLN(total)}. Odśwież stronę i sprawdź ją przed przelewem.`)
    if (total < 0) throw new WorkError('Potrącenia są większe niż zarobek. Popraw je.')
    if (days.length === 0 && total === 0) throw new WorkError('Nie ma czego wypłacić.')
    await payload.update({ collection: 'payouts', id: payout.id, data: { status: 'paid', base, days: days.length, total, paidAt: atNoon(today()) }, depth: 0, req })
    if (days.length > 0) {
      const closed = await payload.update({ collection: 'work-days', where: { id: { in: days.map((day) => day.id) } }, data: { payout: payout.id }, depth: 0, req })
      if (closed.errors.length > 0 || closed.docs.length !== days.length) throw new Error('Nie wszystkie dni udało się zamknąć')
    }
    return `Zapisano wypłatę: ${formatPLN(total)}.`
  })
}

export async function undoPaid(payoutId: unknown): Promise<ActionResult> {
  if (!isId(payoutId)) return fail('Odśwież stronę i spróbuj ponownie.')
  return change('cofnięcie wypłaty', async (payload, req, lock) => {
    const payout = await payload.findByID({ collection: 'payouts', id: payoutId, depth: 0, disableErrors: true, req })
    if (!payout || payout.status !== 'paid') throw new WorkError('Ta wypłata jest już cofnięta. Odśwież stronę.')
    await lock(`wyplata:${typeof payout.employee === 'number' ? payout.employee : payout.employee.id}`)
    const opened = await payload.update({ collection: 'work-days', where: { payout: { equals: payoutId } }, data: { payout: null }, depth: 0, req })
    if (opened.errors.length > 0) throw new Error('Nie wszystkie dni udało się otworzyć')
    await payload.update({ collection: 'payouts', id: payoutId, data: { status: 'draft', base: null, days: null, total: null, paidAt: null }, depth: 0, req })
    return `Cofnięto wypłatę za ${monthLabel(payout.month)}. Dni pracy znów można poprawiać.`
  })
}

// ─── Faktury ────────────────────────────────────────────────────────────────

export async function issueInvoice(orderNumber: unknown, saleDate: unknown): Promise<ActionResult> {
  const number = typeof orderNumber === 'string' ? orderNumber.trim().toUpperCase().slice(0, 40) : ''
  if (!number) return fail('Wpisz numer zamówienia.')
  const issueDate = today()
  if (!isDay(saleDate) || saleDate > issueDate) return fail('Podaj dzień dostawy lub zapłaty — nie późniejszy niż dziś.')
  return change('wystawienie faktury', async (payload, req, lock) => {
    // Kolejka na wspólny numer: dwie faktury wystawione naraz dostaną kolejne numery, bez dziur i powtórek.
    await lock('faktury')
    const [settings, orders] = await Promise.all([
      payload.findGlobal({ slug: 'settings', depth: 0, req }),
      payload.find({ collection: 'orders', where: { orderNumber: { equals: number } }, depth: 0, limit: 1, req }),
    ])
    const missing = missingForInvoice(settings)
    if (missing.length > 0) throw new WorkError(`Najpierw uzupełnij w ustawieniach sklepu: ${missing.join(', ')}.`)
    const order = orders.docs[0]
    if (!order) throw new WorkError(`Nie ma zamówienia ${number}.`)
    if (order.isTest) throw new WorkError('To zamówienie testowe. Faktury wystawiasz tylko do prawdziwych zamówień.')
    if (order.status === 'cancelled') throw new WorkError('To zamówienie jest anulowane.')
    if (order.invoice?.wanted && !needsInvoice(order)) throw new WorkError('To zamówienie nie jest jeszcze zapłacone ani wysłane.')
    const existing = await payload.find({ collection: 'invoices', where: { and: [{ kind: { equals: 'sale' } }, { order: { equals: order.id } }] }, depth: 0, limit: 1, req })
    if (existing.docs[0]) throw new WorkError(`Do tego zamówienia jest już faktura ${existing.docs[0].number}.`)

    const period = issueDate.slice(0, 7)
    const last = await payload.find({ collection: 'invoices', where: { period: { equals: period } }, depth: 0, limit: 1, sort: '-sequence', req })
    const sequence = (last.docs[0]?.sequence ?? 0) + 1
    const document = buildInvoice(order, settings, { number: invoiceNumber(settings.invoicing?.prefix, sequence, period), issueDate, saleDate })
    await payload.create({
      collection: 'invoices',
      data: {
        kind: 'sale',
        number: document.number,
        partner: document.buyer.name,
        partnerNip: document.buyer.nip,
        issueDate: atNoon(issueDate),
        dueDate: document.payment.dueDate ? atNoon(document.payment.dueDate) : null,
        paidAt: document.payment.paid ? atNoon(saleDate) : null,
        net: document.net,
        vat: document.vat,
        gross: document.gross,
        order: order.id,
        period,
        sequence,
        document: document as unknown as Record<string, unknown>,
      },
      depth: 0,
      req,
    })
    return document.buyer.nip ? `Faktura ${document.number} jest gotowa. Wyślij ją dziś do KSeF.` : `Wystawiono fakturę ${document.number}.`
  })
}

/** Pomyłkę można wycofać tylko od razu: ostatnią fakturę w miesiącu, tego samego dnia i zanim trafi do KSeF. */
export async function discardInvoice(invoiceId: unknown): Promise<ActionResult> {
  if (!isId(invoiceId)) return fail('Odśwież stronę i spróbuj ponownie.')
  return change('wycofanie faktury', async (payload, req, lock) => {
    await lock('faktury')
    const invoice = await payload.findByID({ collection: 'invoices', id: invoiceId, depth: 0, disableErrors: true, req })
    if (!invoice?.period) throw new WorkError('Nie ma już tej faktury. Odśwież stronę.')
    const last = await payload.find({ collection: 'invoices', where: { period: { equals: invoice.period } }, depth: 0, limit: 1, sort: '-sequence', req })
    if (invoice.ksefNumber || last.docs[0]?.id !== invoice.id || invoice.issueDate.slice(0, 10) !== today()) {
      throw new WorkError('Tej faktury nie można już wycofać. Pomyłkę poprawia się fakturą korygującą — pomoże księgowość.')
    }
    await payload.delete({ collection: 'invoices', id: invoiceId, req, context: { discard: true } })
    return 'Faktura wycofana. Jej numer dostanie następna.'
  })
}

export async function saveKsefNumber(invoiceId: unknown, value: unknown): Promise<ActionResult> {
  const number = typeof value === 'string' ? value.trim().toUpperCase() : ''
  if (!isId(invoiceId) || !KSEF_NUMBER.test(number)) return fail('To nie wygląda na numer KSeF. Skopiuj go w całości z aplikacji KSeF.')
  return change('numer KSeF', async (payload, req) => {
    await payload.update({ collection: 'invoices', id: invoiceId, data: { ksefNumber: number }, depth: 0, req })
    return 'Numer KSeF zapisany.'
  })
}

export async function setInvoicePaid(invoiceId: unknown, paid: unknown): Promise<ActionResult> {
  if (!isId(invoiceId)) return fail('Odśwież stronę i spróbuj ponownie.')
  return change('zapłata faktury', async (payload, req) => {
    await payload.update({ collection: 'invoices', id: invoiceId, data: { paidAt: paid === true ? atNoon(today()) : null }, depth: 0, req })
    return paid === true ? 'Oznaczono jako zapłaconą.' : 'Faktura wróciła do niezapłaconych.'
  })
}

// ─── Zgłoszenia ─────────────────────────────────────────────────────────────

export async function answerReport(reportId: unknown, reply: unknown, status: unknown): Promise<ActionResult> {
  const text = typeof reply === 'string' ? reply.trim().slice(0, 4000) : ''
  if (!isId(reportId) || (status !== 'open' && status !== 'closed')) return fail('Odśwież stronę i spróbuj ponownie.')
  return change('odpowiedź na zgłoszenie', async (payload, req) => {
    await payload.update({ collection: 'reports', id: reportId, data: { reply: text || null, status }, depth: 0, req })
    return 'Zapisano.'
  })
}
