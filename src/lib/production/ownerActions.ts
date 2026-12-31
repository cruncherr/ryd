'use server'

import { refresh } from 'next/cache'

import { getPayloadClient } from '@/lib/payload'
import { logEvent } from '@/lib/security/log'

import type { ActionResult } from './actions'
import { ACTIVE_STATUSES } from './calendar'
import { isDay } from './days'
import { newKey, type KeyName } from './keys'
import { getOwner } from './session'

const EXPIRED: ActionResult = { ok: false, message: 'Sesja wygasła. Zaloguj się ponownie.' }

/** Pusty termin wraca do wyliczonego z czasu realizacji. */
export async function setDueDate(orderId: unknown, day: unknown): Promise<ActionResult> {
  const owner = await getOwner()
  if (!owner) return EXPIRED
  if (typeof orderId !== 'number' || !Number.isInteger(orderId) || (day !== '' && !isDay(day))) return { ok: false, message: 'Wybierz poprawną datę.' }
  const payload = await getPayloadClient()
  try {
    const result = await payload.update({
      collection: 'orders',
      where: { and: [{ id: { equals: orderId } }, { status: { in: ACTIVE_STATUSES } }] },
      data: { dueDate: day ? `${String(day)}T12:00:00.000Z` : null },
      depth: 0,
    })
    if (result.docs.length === 0) return { ok: false, message: 'To zamówienie jest już wysłane albo anulowane. Odśwież stronę.' }
    await logEvent(payload, { who: owner.name, what: `Termin wysyłki ${result.docs[0]?.orderNumber ?? ''}: ${day ? String(day) : 'wyliczony'}`, kind: 'change' })
  } catch (error) {
    payload.logger.error({ err: error }, 'Błąd zapisu terminu wysyłki')
    return { ok: false, message: 'Nie udało się zapisać terminu. Spróbuj ponownie.' }
  }
  refresh()
  return { ok: true, message: day ? 'Termin zapisany.' : 'Przywrócono termin wyliczony.' }
}

export async function createKey(name: unknown): Promise<ActionResult> {
  const owner = await getOwner()
  if (!owner) return EXPIRED
  if (name !== 'calendarKey' && name !== 'reportKey') return { ok: false, message: 'Nieznany klucz.' }
  const payload = await getPayloadClient()
  try {
    await payload.updateGlobal({ slug: 'production', data: { [name satisfies KeyName]: newKey() }, depth: 0 })
    await logEvent(payload, { who: owner.name, what: name === 'calendarKey' ? 'Nowy link do kalendarza' : 'Nowy klucz do raportu', kind: 'security' })
  } catch (error) {
    payload.logger.error({ err: error }, 'Błąd tworzenia klucza')
    return { ok: false, message: 'Nie udało się utworzyć klucza. Spróbuj ponownie.' }
  }
  refresh()
  return { ok: true, message: 'Gotowe.' }
}
