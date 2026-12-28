import type { Where } from 'payload'
import { cache } from 'react'

import { getPayloadClient } from '@/lib/payload'
import { getSettings } from '@/lib/queries'
import { summarize, type RatingSummary } from '@/lib/reviews'
import type { Review } from '@/payload-types'

/**
 * Odczyt opinii po stronie serwera. Kolekcja jest dostępna tylko dla panelu, więc sklep pobiera
 * wyłącznie opinie opublikowane — a po uruchomieniu sprzedaży także bez tych z zamówień testowych.
 */

export type PublicReview = {
  id: number
  rating: number
  title: string | null
  body: string
  authorName: string
  reply: string | null
  createdAt: string
}

export type LatestReview = PublicReview & { productTitle: string; productSlug: string }

const relationId = (value: unknown): number | null => {
  if (typeof value === 'number') return value
  if (typeof value === 'object' && value !== null && typeof (value as { id?: unknown }).id === 'number') return (value as { id: number }).id
  return null
}

const publicWhere = cache(async (): Promise<Where> => {
  const settings = await getSettings()
  const conditions: Where[] = [{ status: { equals: 'published' } }]
  if (settings.storeStatus === 'live') conditions.push({ isTest: { not_equals: true } })
  return { and: conditions }
})

const toPublic = (review: Review): PublicReview => ({
  id: review.id,
  rating: review.rating,
  title: review.title?.trim() || null,
  body: review.body,
  authorName: review.authorName,
  reply: review.reply?.trim() || null,
  createdAt: review.createdAt,
})

/** Średnia i liczba opinii każdego produktu — jedno zapytanie na wyświetlenie strony. */
export const getRatingSummaries = cache(async (): Promise<Map<number, RatingSummary>> => {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'reviews',
    depth: 0,
    limit: 0,
    pagination: false,
    overrideAccess: true,
    select: { product: true, rating: true },
    where: await publicWhere(),
  })
  const ratings = new Map<number, number[]>()
  for (const review of result.docs) {
    const productId = relationId(review.product)
    if (productId === null) continue
    ratings.set(productId, [...(ratings.get(productId) ?? []), review.rating])
  }
  return new Map([...ratings].map(([productId, values]) => [productId, summarize(values)]))
})

/** Opinie jednego produktu, od najnowszej. */
export const getProductReviews = cache(async (productId: number): Promise<PublicReview[]> => {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'reviews',
    depth: 0,
    limit: 200,
    pagination: false,
    overrideAccess: true,
    sort: '-createdAt',
    where: { and: [await publicWhere(), { product: { equals: productId } }] },
  })
  return result.docs.map(toPublic)
})

/** Najnowsze opinie w całym sklepie — do strony głównej. */
export const getLatestReviews = cache(async (limit: number): Promise<LatestReview[]> => {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'reviews',
    depth: 1,
    limit,
    overrideAccess: true,
    sort: '-createdAt',
    where: await publicWhere(),
  })
  return result.docs.flatMap((review) => {
    const product = typeof review.product === 'object' ? review.product : null
    if (!product || product._status !== 'published') return []
    return [{ ...toPublic(review), productTitle: product.title, productSlug: product.slug }]
  })
})

/** Opinie wystawione w ramach zamówienia (z ich stanem) — do strony zamówienia klienta. */
export type OrderReviewState = { status: Review['status']; reason: string | null }

export async function getOrderReviews(orderId: number): Promise<Map<number, OrderReviewState>> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'reviews',
    depth: 0,
    limit: 50,
    pagination: false,
    overrideAccess: true,
    select: { product: true, status: true, rejectionReason: true },
    where: { order: { equals: orderId } },
  })
  const map = new Map<number, OrderReviewState>()
  for (const review of result.docs) {
    const productId = relationId(review.product)
    if (productId !== null) map.set(productId, { status: review.status, reason: review.rejectionReason?.trim() || null })
  }
  return map
}
