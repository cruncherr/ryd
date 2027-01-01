'use server'

import { refresh } from 'next/cache'
import type { Payload } from 'payload'
import { z } from 'zod'

import { syncNow } from '@/lib/campaigns/sync'
import { missingForSale } from '@/lib/productInfo'
import { getPayloadClient } from '@/lib/payload'
import type { ActionResult } from '@/lib/production/actions'
import { getOwner } from '@/lib/production/session'
import { logEvent } from '@/lib/security/log'

/** Decyzje szefa: inwestycje, kampanie i wpisy. Każda zostaje w dzienniku. */
async function decide(run: (payload: Payload) => Promise<{ message: string; log: string }>): Promise<ActionResult> {
  const owner = await getOwner()
  if (!owner) return { ok: false, message: 'Sesja wygasła. Zaloguj się ponownie.' }
  const payload = await getPayloadClient()
  try {
    const { message, log } = await run(payload)
    await logEvent(payload, { who: owner.name, what: log, kind: 'change' })
    refresh()
    return { ok: true, message }
  } catch (error) {
    payload.logger.error({ err: error }, 'Błąd zapisu decyzji właściciela')
    return { ok: false, message: 'Nie udało się zapisać. Spróbuj ponownie.' }
  }
}

const idSchema = z.number().int().positive()

export async function decideProposal(id: unknown, decision: unknown, note: unknown): Promise<ActionResult> {
  const parsed = z.object({ id: idSchema, decision: z.enum(['open', 'accepted', 'rejected', 'done']), note: z.string().trim().max(500) }).safeParse({ id, decision, note: note ?? '' })
  if (!parsed.success) return { ok: false, message: 'Odśwież stronę i spróbuj ponownie.' }
  return decide(async (payload) => {
    const { decision: status } = parsed.data
    const doc = await payload.update({
      collection: 'proposals',
      id: parsed.data.id,
      data: { status, decidedAt: status === 'open' ? null : new Date().toISOString(), ...(parsed.data.note ? { note: parsed.data.note } : {}) },
      depth: 0,
    })
    const text = { open: 'Wróciło do decyzji.', accepted: 'Zaakceptowane. Następne kroki są pod spodem.', rejected: 'Odłożone. Nic nie kupujemy.', done: 'Oznaczone jako wdrożone.' }[status]
    return { message: text, log: `Inwestycja „${doc.title}”: ${{ open: 'do decyzji', accepted: 'akceptacja', rejected: 'nie teraz', done: 'wdrożona' }[status]}` }
  })
}

export async function toggleCampaign(id: unknown, active: unknown): Promise<ActionResult> {
  const parsed = z.object({ id: idSchema, active: z.boolean() }).safeParse({ id, active })
  if (!parsed.success) return { ok: false, message: 'Odśwież stronę i spróbuj ponownie.' }
  return decide(async (payload) => {
    const doc = await payload.update({ collection: 'campaigns', id: parsed.data.id, data: { active: parsed.data.active }, depth: 0 })
    const { failed } = await syncNow(payload)
    const prices = failed > 0 ? 'Część cen zmieni się za kilka minut.' : 'Ceny wróciły do zwykłych.'
    return { message: parsed.data.active ? 'Kampania włączona.' : `Kampania odwołana. ${prices}`, log: `Kampania „${doc.name}”: ${parsed.data.active ? 'włączona' : 'odwołana'}` }
  })
}

export async function toggleArticle(id: unknown, active: unknown): Promise<ActionResult> {
  const parsed = z.object({ id: idSchema, active: z.boolean() }).safeParse({ id, active })
  if (!parsed.success) return { ok: false, message: 'Odśwież stronę i spróbuj ponownie.' }
  return decide(async (payload) => {
    const doc = await payload.update({ collection: 'articles', id: parsed.data.id, data: { active: parsed.data.active }, depth: 0 })
    return { message: parsed.data.active ? 'Wpis będzie w sklepie.' : 'Wpis ukryty.', log: `Wpis „${doc.title}”: ${parsed.data.active ? 'włączony' : 'ukryty'}` }
  })
}

const centimetres = z.number().int().min(1).max(600)
const measuresSchema = z.object({
  id: idSchema,
  width: centimetres,
  depth: centimetres,
  height: centimetres,
  sleepWidth: centimetres.nullable(),
  sleepLength: centimetres.nullable(),
})

/** Wymiary wpisane przez szefa. Mebel z kompletem danych od razu trafia do sprzedaży. */
export async function saveMeasures(input: unknown): Promise<ActionResult> {
  const parsed = measuresSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Wpisz szerokość, głębokość i wysokość w pełnych centymetrach, od 1 do 600.' }
  const { id, ...values } = parsed.data
  if (Boolean(values.sleepWidth) !== Boolean(values.sleepLength)) return { ok: false, message: 'Spanie wymaga obu wymiarów: szerokości i długości.' }
  return decide(async (payload) => {
    const current = await payload.findByID({ collection: 'products', id, depth: 0, draft: true })
    const dimensions = { ...current.dimensions, ...values }
    const publish = current._status === 'published' || missingForSale({ ...current, dimensions }).length === 0
    const doc = await payload.update({ collection: 'products', id, draft: !publish, data: { dimensions, ...(publish ? { _status: 'published' as const } : {}) }, depth: 0 })
    return { message: publish ? 'Zapisane. Ten mebel można już kupić.' : 'Wymiary zapisane.', log: `Wymiary „${doc.title}”: ${values.width} × ${values.depth} × ${values.height} cm` }
  })
}
