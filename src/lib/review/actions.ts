'use server'

import { runAfterResponse } from '@/lib/afterResponse'
import { sendReviewNotification } from '@/lib/email/send'
import { findOrderByToken } from '@/lib/orders/find'
import { getPayloadClient } from '@/lib/payload'
import { clientFingerprint, rateLimit } from '@/lib/rateLimit'
import { canReview } from '@/lib/reviews'
import { validateReview, type ReviewErrors } from '@/lib/validation'

export type ReviewResult = { ok: true } | { ok: false; message: string; fieldErrors?: ReviewErrors }

const GENERIC_ERROR = 'Nie udało się zapisać opinii. Spróbuj ponownie za chwilę albo napisz do nas.'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const productIdOf = (value: unknown): number | null => {
  if (typeof value === 'number') return value
  if (typeof value === 'object' && value !== null && typeof (value as { id?: unknown }).id === 'number') return (value as { id: number }).id
  return null
}

/**
 * Opinia o kupionym produkcie. Sprawdzamy dowód zakupu: tajny klucz zamówienia z odnośnika,
 * stan zamówienia (wysłane albo zrealizowane) i to, że produkt naprawdę był w zamówieniu.
 * Opinia czeka na sprawdzenie w panelu, zanim pokaże się w sklepie.
 */
export async function submitReview(input: unknown): Promise<ReviewResult> {
  const payload = await getPayloadClient()
  try {
    const body = isRecord(input) ? input : {}
    if (typeof body.website === 'string' && body.website.trim() !== '') return { ok: true }

    const { values, errors } = validateReview(body.form)
    if (Object.keys(errors).length > 0) {
      return { ok: false, message: 'Sprawdź zaznaczone pola i spróbuj ponownie.', fieldErrors: errors }
    }

    const fingerprint = await clientFingerprint()
    if (!rateLimit(`review:${fingerprint}`, 10, 30 * 60_000)) {
      return { ok: false, message: 'Wysłano już kilka opinii w krótkim czasie. Odczekaj chwilę i spróbuj ponownie.' }
    }

    const order = await findOrderByToken(payload, body.token, 0)
    if (!order) return { ok: false, message: 'Nie znaleźliśmy tego zamówienia.' }
    if (order.status === 'cancelled' || !canReview(order)) {
      return { ok: false, message: 'Opinię wystawisz, gdy zamówienie zostanie wysłane.' }
    }

    const productId = typeof body.productId === 'number' ? body.productId : null
    const item = order.items.find((entry) => productIdOf(entry.product) === productId)
    if (!productId || !item) return { ok: false, message: 'Tego produktu nie ma w zamówieniu.' }

    const existing = await payload.count({
      collection: 'reviews',
      overrideAccess: true,
      where: { and: [{ order: { equals: order.id } }, { product: { equals: productId } }] },
    })
    if (existing.totalDocs > 0) return { ok: false, message: 'Ten produkt ma już Twoją opinię. Dziękujemy!' }

    const review = await payload.create({
      collection: 'reviews',
      overrideAccess: true,
      // Czekająca opinia niczego jeszcze w sklepie nie zmienia — strony odświeży dopiero jej publikacja.
      context: { skipRevalidate: true },
      data: {
        status: 'pending',
        rating: values.rating,
        title: values.title || null,
        body: values.body,
        authorName: values.authorName,
        product: productId,
        order: order.id,
        isTest: Boolean(order.isTest),
      },
    })

    runAfterResponse(payload, async () => {
      await sendReviewNotification(payload, review.id)
    })
    return { ok: true }
  } catch (error) {
    payload.logger.error({ err: error }, 'Błąd zapisu opinii')
    return { ok: false, message: GENERIC_ERROR }
  }
}
