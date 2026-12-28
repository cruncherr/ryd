'use server'

import { runAfterResponse } from '@/lib/afterResponse'
import { sendContactNotification } from '@/lib/email/send'
import { getPayloadClient } from '@/lib/payload'
import { clientFingerprint, rateLimit } from '@/lib/rateLimit'
import { NEWSLETTER_CONSENT, validateSignup, type SignupErrors } from '@/lib/validation'

export type SignupResult = { ok: true } | { ok: false; message: string; fieldErrors?: SignupErrors }

const GENERIC_ERROR = 'Nie udało się zapisać zgłoszenia. Spróbuj ponownie za chwilę albo napisz do nas.'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Opublikowany produkt, którego dotyczy prośba o powiadomienie (tylko nazwa — bez danych z panelu). */
async function findProduct(productId: unknown) {
  if (typeof productId !== 'number' || !Number.isInteger(productId) || productId <= 0) return null
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'products',
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: false,
    select: { title: true },
    where: { and: [{ id: { equals: productId } }, { _status: { equals: 'published' } }] },
  })
  return result.docs[0] ?? null
}

/**
 * Zapis do newslettera (bez produktu) albo prośba o powiadomienie, gdy produkt znów będzie
 * dostępny. Zgłoszenie trafia do „Wiadomości” w panelu, a sklep dostaje powiadomienie e-mailem.
 */
export async function subscribe(input: unknown): Promise<SignupResult> {
  const payload = await getPayloadClient()
  try {
    const body = isRecord(input) ? input : {}
    // Pole-pułapka: człowiek go nie widzi, automat wypełnia. Udajemy sukces.
    if (typeof body.website === 'string' && body.website.trim() !== '') return { ok: true }

    const { values, errors } = validateSignup(body.form)
    const newsletter = body.productId === undefined || body.productId === null
    if (newsletter && body.consent !== true) errors.consent = 'Zaznacz zgodę, żebyśmy mogli wysyłać Ci newsletter.'
    if (Object.keys(errors).length > 0) {
      return { ok: false, message: 'Sprawdź zaznaczone pola i spróbuj ponownie.', fieldErrors: errors }
    }

    const fingerprint = await clientFingerprint()
    if (!rateLimit(`signup:${fingerprint}`, 4, 30 * 60_000)) {
      return { ok: false, message: 'Wysłano już kilka zgłoszeń w krótkim czasie. Odczekaj chwilę albo napisz do nas.' }
    }

    const wantsProduct = body.productId !== undefined && body.productId !== null
    const product = wantsProduct ? await findProduct(body.productId) : null
    if (wantsProduct && !product) return { ok: false, message: 'Tego produktu nie ma już w sklepie.' }

    // Ten sam adres zapisany już na to samo — nie dublujemy wpisu, ale potwierdzamy zapis.
    const existing = await payload.count({
      collection: 'messages',
      where: {
        and: [
          { kind: { equals: 'waitlist' } },
          { email: { equals: values.email } },
          product ? { product: { equals: product.id } } : { product: { exists: false } },
        ],
      },
    })
    if (existing.totalDocs > 0) return { ok: true }

    const message = await payload.create({
      collection: 'messages',
      data: {
        kind: 'waitlist',
        name: values.name,
        email: values.email,
        phone: values.phone || null,
        product: product?.id ?? null,
        message: product
          ? `Prośba o powiadomienie, gdy „${product.title}” znów będzie dostępny.`
          : `Zapis do newslettera. Udzielona zgoda: „${NEWSLETTER_CONSENT}”`,
        source: product ? `Strona produktu: ${product.title}` : 'Newsletter',
      },
    })

    runAfterResponse(payload, async () => {
      await sendContactNotification(payload, message)
    })
    return { ok: true }
  } catch (error) {
    payload.logger.error({ err: error }, 'Błąd zapisu do newslettera lub powiadomienia')
    return { ok: false, message: GENERIC_ERROR }
  }
}
