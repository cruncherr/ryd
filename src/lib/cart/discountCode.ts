import type { Payload } from 'payload'

import { normalizeCode, type DiscountCodeRule } from './discounts'

export type CodeLookup = { ok: true; rule: DiscountCodeRule } | { ok: false; message: string }

const UNKNOWN = 'Nie znamy takiego kodu. Sprawdź, czy nie ma w nim literówki.'
const EXPIRED = 'Ten kod nie jest już ważny.'

/** Szuka aktywnego kodu w bazie i sprawdza termin oraz liczbę użyć (zamówienia nieanulowane). */
export async function findDiscountCode(payload: Payload, raw: unknown, now: Date = new Date()): Promise<CodeLookup> {
  const code = typeof raw === 'string' ? normalizeCode(raw) : ''
  if (!/^[A-Z0-9-]{3,24}$/.test(code)) return { ok: false, message: UNKNOWN }

  const found = await payload.find({ collection: 'discount-codes', where: { code: { equals: code } }, limit: 1, depth: 0, pagination: false })
  const doc = found.docs[0]
  if (!doc || doc.active === false) return { ok: false, message: UNKNOWN }
  if (doc.startsAt && now < new Date(doc.startsAt)) return { ok: false, message: 'Ten kod jeszcze nie obowiązuje.' }
  if (doc.endsAt && now >= new Date(doc.endsAt)) return { ok: false, message: EXPIRED }

  if (doc.maxUses) {
    const used = await payload.count({
      collection: 'orders',
      where: { and: [{ discountCode: { equals: code } }, { status: { not_equals: 'cancelled' } }] },
    })
    if (used.totalDocs >= doc.maxUses) return { ok: false, message: 'Ten kod został już wykorzystany.' }
  }

  return {
    ok: true,
    rule: { code, kind: doc.kind, value: doc.value, minSubtotal: doc.minSubtotal ?? 0, includeSale: Boolean(doc.includeSale) },
  }
}
