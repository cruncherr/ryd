'use server'

import { runAfterResponse } from '@/lib/afterResponse'
import { sendWithdrawalEmails } from '@/lib/email/send'
import { findOrderByToken } from '@/lib/orders/find'
import { getPayloadClient } from '@/lib/payload'
import { clientFingerprint, rateLimit } from '@/lib/rateLimit'
import { validateWithdrawal, WHOLE_ORDER, type WithdrawalErrors } from '@/lib/validation'
import type { Order } from '@/payload-types'

import { describeItems } from './items'

export type WithdrawalReceipt = {
  submittedAt: string
  name: string
  orderNumber: string
  email: string
  items: string
  note: string | null
}

export type WithdrawalResult = { ok: true; receipt: WithdrawalReceipt } | { ok: false; message: string; fieldErrors?: WithdrawalErrors }

const GENERIC_ERROR =
  'Nie udało się przyjąć oświadczenia. Spróbuj ponownie za chwilę albo wyślij je e-mailem — liczy się data wysłania.'
const REPEAT_WINDOW = 10 * 60_000

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Oświadczenie o odstąpieniu od umowy (krok „Potwierdź odstąpienie”). Przyjmujemy je zawsze, gdy da się
 * rozpoznać umowę — także jeśli numer i e-mail nie pasują do zamówienia w bazie albo minął termin; ocenia to
 * człowiek. Odpowiedź nie zdradza, czy takie zamówienie istnieje.
 */
export async function submitWithdrawal(input: unknown): Promise<WithdrawalResult> {
  const payload = await getPayloadClient()
  try {
    const body = isRecord(input) ? input : {}
    const form = isRecord(body.form) ? body.form : {}

    // Klient wszedł ze strony swojego zamówienia: numer i nazwy produktów bierzemy z bazy, nie z przeglądarki.
    const byToken: Order | null = body.token ? await findOrderByToken(payload, body.token, 0) : null
    const picked = Array.isArray(body.itemIndexes) ? body.itemIndexes.filter((index): index is number => Number.isInteger(index)) : []
    const trusted = byToken
      ? { orderNumber: byToken.orderNumber, items: picked.length === 0 ? '' : describeItems(byToken.items, picked) }
      : {}

    const { values, errors } = validateWithdrawal({ ...form, ...trusted })
    // Nazwy z zamówienia są zaufane, a mogą zawierać znaki, których nie przyjmujemy od nieznanego nadawcy.
    if (byToken && picked.length > 0) {
      delete errors.items
      values.items = trusted.items ?? values.items
    }
    if (Object.keys(errors).length > 0) {
      return { ok: false, message: 'Sprawdź zaznaczone pola i spróbuj ponownie.', fieldErrors: errors }
    }
    if (typeof body.website === 'string' && body.website.trim() !== '') return { ok: false, message: GENERIC_ERROR }

    // Ponowione kliknięcie (np. po zerwanym połączeniu) zwraca to samo potwierdzenie, bez drugiego wpisu.
    const repeated = await payload.find({
      collection: 'withdrawals',
      depth: 0,
      limit: 1,
      pagination: false,
      where: {
        and: [
          { orderNumber: { equals: values.orderNumber } },
          { email: { equals: values.email } },
          { items: { equals: values.items } },
          { submittedAt: { greater_than: new Date(Date.now() - REPEAT_WINDOW).toISOString() } },
        ],
      },
    })
    const previous = repeated.docs[0]
    if (previous) {
      return { ok: true, receipt: { ...values, note: previous.note ?? null, submittedAt: previous.submittedAt } }
    }

    const fingerprint = await clientFingerprint()
    if (!rateLimit(`withdrawal:${fingerprint}`, 6, 30 * 60_000)) {
      return { ok: false, message: 'Zbyt wiele zgłoszeń w krótkim czasie. Odczekaj chwilę albo wyślij oświadczenie e-mailem — jest tak samo ważne.' }
    }

    let order = byToken
    if (!order) {
      const found = await payload.find({
        collection: 'orders',
        depth: 0,
        limit: 1,
        pagination: false,
        where: { and: [{ orderNumber: { equals: values.orderNumber.toUpperCase() } }, { email: { equals: values.email } }] },
      })
      order = found.docs[0] ?? null
    }

    const submittedAt = new Date().toISOString()
    const withdrawal = await payload.create({
      collection: 'withdrawals',
      data: {
        status: 'new',
        submittedAt,
        order: order?.id ?? null,
        orderNumber: values.orderNumber,
        name: values.name,
        email: values.email,
        items: values.items || WHOLE_ORDER,
        note: values.note || null,
        isTest: Boolean(order?.isTest),
      },
    })

    runAfterResponse(payload, () => sendWithdrawalEmails(payload, withdrawal.id))
    return { ok: true, receipt: { ...values, note: values.note || null, submittedAt } }
  } catch (error) {
    payload.logger.error({ err: error }, 'Błąd przyjmowania odstąpienia od umowy')
    return { ok: false, message: GENERIC_ERROR }
  }
}
