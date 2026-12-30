import type { PayloadRequest } from 'payload'

import { asCategory } from '@/lib/catalog'
import type { Product, WorkshopCard } from '@/payload-types'

import { defaultParts } from './parts'

type CardProduct = Pick<Product, 'id' | 'title' | 'category' | 'dimensions' | 'sideChoice'> & Partial<Pick<Product, 'resale'>>

/** Lista elementów na start: wynika z kategorii i wymiarów produktu. */
export function startingParts(product: CardProduct, category: string): NonNullable<WorkshopCard['parts']> {
  const size = product.dimensions
  return defaultParts({
    category,
    corner: Boolean(product.sideChoice || size?.chaiseWidth || size?.bodyDepth) || category === 'narozniki',
    sleeper: Boolean(size?.sleepWidth && size.sleepLength),
  }).map((part) => ({ ...part, segments: [...part.segments] }))
}

/**
 * Pilnuje, żeby każdy produkt miał kartę warsztatową. Istniejącej karty nie zmienia (poza nazwą mebla),
 * więc poprawki właściciela nigdy nie znikną.
 */
export async function ensureWorkshopCard(req: PayloadRequest, product: CardProduct): Promise<boolean> {
  const { payload } = req
  const existing = await payload.find({ collection: 'workshop-cards', where: { product: { equals: product.id } }, depth: 0, limit: 1, select: { title: true }, req })
  const card = existing.docs[0]
  if (card) {
    if (card.title !== product.title) await payload.update({ collection: 'workshop-cards', id: card.id, data: { title: product.title }, depth: 0, req })
    return false
  }
  // Towar kupowany gotowy (np. materac) nie przechodzi przez warsztat.
  if (product.resale) return false
  // Nowy szkic produktu nie ma jeszcze kategorii — karta powstanie przy zapisie, w którym się pojawi.
  if (!product.category || !product.title) return false
  const category =
    asCategory(product.category) ?? (await payload.findByID({ collection: 'categories', id: product.category as number, depth: 0, disableErrors: true, req }))
  await payload.create({
    collection: 'workshop-cards',
    data: { title: product.title, product: product.id, verified: false, parts: startingParts(product, category?.slug ?? '') },
    depth: 0,
    req,
  })
  return true
}
