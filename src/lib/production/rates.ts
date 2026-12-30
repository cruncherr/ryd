import type { PayloadRequest } from 'payload'

import type { WorkDay } from '@/payload-types'

import type { PartKind } from './parts'
import { rateFor, type PriceList } from './pay'

type Entries = NonNullable<WorkDay['entries']>

const relId = (value: unknown): number | null => {
  if (typeof value === 'number') return value
  return typeof value === 'object' && value !== null && typeof (value as { id?: unknown }).id === 'number' ? (value as { id: number }).id : null
}

/** Uzupełnia puste stawki z karty mebla lub cennika; wpisanych (także ręcznie przez właściciela) nie zmienia. */
export async function withRates(req: PayloadRequest, entries: Entries): Promise<Entries> {
  const cardIds = [...new Set(entries.filter((entry) => typeof entry.rate !== 'number').flatMap((entry) => relId(entry.card) ?? []))]
  if (cardIds.length === 0) return entries
  const [cards, production] = await Promise.all([
    req.payload.find({ collection: 'workshop-cards', where: { id: { in: cardIds } }, depth: 0, pagination: false, req }),
    req.payload.findGlobal({ slug: 'production', depth: 0, req }),
  ])
  const priceList = (production.rates ?? {}) as PriceList
  return entries.map((entry) => {
    if (typeof entry.rate === 'number') return entry
    const card = cards.docs.find((doc) => doc.id === relId(entry.card))
    const part = card?.parts?.find((item) => item.id === entry.partId)
    return part ? { ...entry, rate: rateFor(part.rates, part.kind as PartKind, entry.segment, priceList) } : entry
  })
}

/** Po uzupełnieniu cennika albo karty: dopisuje stawki do niezatwierdzonych dni, w których ich brakowało. */
export async function fillMissingRates(req: PayloadRequest, cardId?: number): Promise<void> {
  const days = await req.payload.find({
    collection: 'work-days',
    where: { status: { not_equals: 'approved' }, missing: { greater_than: 0 }, ...(cardId ? { 'entries.card': { equals: cardId } } : {}) },
    depth: 0,
    pagination: false,
    select: { missing: true },
    req,
  })
  for (const day of days.docs) await req.payload.update({ collection: 'work-days', id: day.id, data: {}, depth: 0, req })
}
