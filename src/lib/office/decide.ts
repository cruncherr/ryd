import { refresh } from 'next/cache'
import type { Payload } from 'payload'

import { getPayloadClient } from '@/lib/payload'
import type { ActionResult } from '@/lib/production/actions'
import { getOwner } from '@/lib/production/session'
import { logEvent } from '@/lib/security/log'

/** Powód, dla którego nic nie zapisaliśmy. Szef czyta go słowo w słowo. */
export class Refusal extends Error {}

/** Decyzje szefa: inwestycje, kampanie, wpisy, wymiary i uruchomienie sklepu. Każda zostaje w dzienniku. */
/** Decyzje szefa: inwestycje, kampanie i wpisy. Każda zostaje w dzienniku. */
export async function decide(run: (payload: Payload) => Promise<{ message: string; log: string }>): Promise<ActionResult> {
  const owner = await getOwner()
  if (!owner) return { ok: false, message: 'Sesja wygasła. Zaloguj się ponownie.' }
  const payload = await getPayloadClient()
  try {
    const { message, log } = await run(payload)
    await logEvent(payload, { who: owner.name, what: log, kind: 'change' })
    refresh()
    return { ok: true, message }
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, message: error.message }
    payload.logger.error({ err: error }, 'Błąd zapisu decyzji właściciela')
    return { ok: false, message: 'Nie udało się zapisać. Spróbuj ponownie.' }
  }
}
