'use server'

import { configForMatch, configOptions, isCustomMade, photoVariants, resolveConfig } from '@/lib/configurator'
import { isMattress, pickMatches, sleepSizes } from '@/lib/matching'
import { getPayloadClient } from '@/lib/payload'
import { getProducts } from '@/lib/queries'
import { clientFingerprint, rateLimit } from '@/lib/rateLimit'
import type { Product } from '@/payload-types'

import { findDiscountCode, type CodeLookup } from './discountCode'
import type { CartLine } from './store'

import { parseCartInput, priceCart, toCartLines, type CartInput } from './pricing'

/**
 * Odświeża koszyk klienta aktualnymi danymi z bazy (ceny, nazwy, dostępność).
 * Wywoływane po otwarciu koszyka i na stronie zamówienia.
 */
export async function refreshCart(raw: unknown): Promise<CartLine[]> {
  return toCartLines(await priceCart(parseCartInput(raw)))
}

const MAX_SUGGESTIONS = 3

/** Produkty pasujące do zawartości koszyka, gotowe do dodania jednym kliknięciem. */
export async function suggestForCart(raw: unknown): Promise<CartLine[]> {
  const input = parseCartInput(raw)
  if (input.length === 0) return []
  const all = await getProducts()
  const byId = new Map(all.map((product) => [product.id, product]))
  const taken = new Set(input.map((line) => line.productId))

  // Po jednym z listy każdego produktu na zmianę — podpowiedzi nie dotyczą tylko pierwszej pozycji koszyka.
  const lists = input.flatMap((line) => {
    const product = byId.get(line.productId)
    if (!product) return []
    const resolved = resolveConfig(configOptions(product), line.config)
    const source = {
      fabric: resolved?.fabric?.id,
      color: resolved?.color?.id,
      customMade: isCustomMade(resolved, photoVariants(product)),
      sleep: resolved?.size ?? sleepSizes(product)[0] ?? null,
    }
    // Do materaca 160 × 200 nie podpowiadamy łóżka 140 × 200 (i odwrotnie).
    const fits = (match: Product) =>
      !(isMattress(product) || isMattress(match)) || sleepSizes(match).some((size) => size.width === source.sleep?.width && size.length === source.sleep.length)
    return [pickMatches(product, all).filter(fits).map((match) => ({ match, source }))]
  })

  const picked: CartInput = []
  for (let round = 0; picked.length < MAX_SUGGESTIONS && lists.some((list) => round < list.length); round += 1) {
    for (const list of lists) {
      const entry = list[round]
      if (!entry || taken.has(entry.match.id) || picked.length >= MAX_SUGGESTIONS) continue
      const photos = photoVariants(entry.match)
      const variant = (entry.match.variants ?? []).find((item) => item.available !== false) ?? entry.match.variants?.[0]
      if (!variant?.id) continue
      taken.add(entry.match.id)
      picked.push({
        productId: entry.match.id,
        variantId: variant.id,
        quantity: 1,
        config: configForMatch(configOptions(entry.match), photos, entry.source),
      })
    }
  }
  return toCartLines(await priceCart(picked)).filter((line) => !line.unavailable)
}

/** Sprawdza kod rabatowy wpisany przy zamówieniu. Kwotę rabatu i tak liczy potem serwer. */
export async function checkDiscountCode(raw: unknown): Promise<CodeLookup> {
  const fingerprint = await clientFingerprint()
  // Limit utrudnia zgadywanie kodów przez automaty.
  if (!rateLimit(`code:${fingerprint}`, 15, 10 * 60_000)) {
    return { ok: false, message: 'Zbyt wiele prób. Odczekaj kilka minut i wpisz kod ponownie.' }
  }
  try {
    return await findDiscountCode(await getPayloadClient(), raw)
  } catch {
    return { ok: false, message: 'Nie udało się sprawdzić kodu. Spróbuj ponownie za chwilę.' }
  }
}
