import { asMedia, deliverySizeOf, isPurchasable, variantImages } from '@/lib/catalog'
import {
  configLine,
  configOptions,
  configSummary,
  configuredPrice,
  hasConfigurator,
  isCustomMade,
  lineKey,
  matchingVariantIndex,
  photoVariants,
  resolveConfig,
  toLineConfig,
  versionName,
  type LineConfig,
} from '@/lib/configurator'
import type { DeliverySize } from '@/lib/constants'
import { effectivePrice, isOnSale, lineTotal, sum } from '@/lib/money'
import { estimatedRows } from '@/lib/productInfo'
import { getProductsByIds } from '@/lib/queries'

import type { CartInput } from './input'
import type { CartLine } from './store'

export { cartInputSchema, parseCartInput, type CartInput } from './input'
export { largestSize, orderTotal, paymentOptions, shippingCostFor, type PaymentOption } from './totals'

/**
 * Jedyne miejsce, w którym powstają kwoty zamówienia. Przeglądarka przysyła wyłącznie
 * identyfikatory i ilości — ceny, nazwy i dostępność zawsze bierzemy z bazy.
 */

export type PricedLine = {
  productId: number
  variantId: string
  quantity: number
  /** Wybór klienta uzupełniony o wartości domyślne (pusty, gdy produkt nie ma konfiguratora). */
  config?: LineConfig
  /** Konfiguracja opisana słowami — trafia do zamówienia, e-maili i panelu. */
  configuration: Array<{ label: string; value: string }>
  title: string
  variantName: string
  sku: string | null
  slug: string
  unitPrice: number
  lineTotal: number
  imageUrl: string | null
  imageId: number | null
  /** Szyty na zamówienie w tkaninie z próbnika — bez prawa do zwrotu. */
  customMade: boolean
  /** Wymiary orientacyjne, do potwierdzenia przed realizacją. */
  estimatedSize?: string
  /** Cena promocyjna — takiego produktu nie obniża rabat na kolejne produkty. */
  onSale: boolean
  /** Gabaryt decydujący o cenie transportu. */
  deliverySize: DeliverySize
  /** Produkt wycofany, niedostępny albo kolor wyłączony ze sprzedaży. */
  unavailable: boolean
}

export type PricedCart = {
  lines: PricedLine[]
  subtotal: number
  itemCount: number
  hasUnavailable: boolean
}

export async function priceCart(input: CartInput): Promise<PricedCart> {
  const products = await getProductsByIds([...new Set(input.map((line) => line.productId))])
  const byId = new Map(products.map((product) => [product.id, product]))

  const lines: PricedLine[] = input.map((line) => {
    const product = byId.get(line.productId)
    const variants = product?.variants ?? []
    const variant = variants.find((item) => item.id === line.variantId)
    const options = product ? configOptions(product) : null
    const configurable = options ? hasConfigurator(options) : false
    const resolved = options ? resolveConfig(options, line.config) : null

    if (!product || !variant || !options || !resolved) {
      return {
        productId: line.productId,
        variantId: line.variantId,
        quantity: line.quantity,
        config: line.config,
        configuration: [],
        title: product?.title ?? 'Produkt niedostępny',
        variantName: product && variant && !resolved ? 'Ta konfiguracja nie jest już dostępna' : (variant?.name ?? ''),
        sku: null,
        slug: product?.slug ?? '',
        unitPrice: 0,
        lineTotal: 0,
        imageUrl: null,
        imageId: null,
        customMade: false,
        onSale: false,
        deliverySize: 'small',
        unavailable: true,
      }
    }

    // Zdjęcie w kolorze wybranym w konfiguratorze, jeśli sprzedawca je dodał; inaczej zdjęcie wariantu.
    const photos = photoVariants(product)
    const matched = matchingVariantIndex(photos, resolved.fabric?.id, resolved.color?.name)
    const photoVariant = matched >= 0 ? variants[matched] : variant
    const image = variantImages(photoVariant)[0] ?? variantImages(variant)[0] ?? null

    // Przy tkaninie z próbnika o dostępności decyduje jej kolor, a przy kolorze ze zdjęć — zestaw zdjęć.
    const unavailable =
      !isPurchasable(product) || (!resolved.fabric && variant.available === false)
    const unitPrice = configuredPrice(effectivePrice(product), resolved)
    const config = configurable ? toLineConfig(resolved) : undefined

    return {
      productId: line.productId,
      variantId: line.variantId,
      quantity: line.quantity,
      config,
      configuration: [...configSummary(resolved, configurable ? versionName(resolved, variants, variant.name) || undefined : undefined), ...estimatedRows(product)],
      title: product.title,
      variantName: configLine(resolved, versionName(resolved, variants, variant.name)),
      sku: variant.sku ?? null,
      slug: product.slug,
      unitPrice,
      lineTotal: unavailable ? 0 : lineTotal(unitPrice, line.quantity),
      imageUrl: asMedia(image)?.sizes?.thumbnail?.url ?? image?.url ?? null,
      imageId: image?.id ?? null,
      customMade: isCustomMade(resolved, photos),
      estimatedSize: estimatedRows(product)[0]?.value,
      onSale: isOnSale(product),
      deliverySize: deliverySizeOf(product),
      unavailable,
    }
  })

  const available = lines.filter((line) => !line.unavailable)

  return {
    lines,
    subtotal: sum(available.map((line) => line.lineTotal)),
    itemCount: available.reduce((total, line) => total + line.quantity, 0),
    hasUnavailable: lines.some((line) => line.unavailable),
  }
}

/** Koszyk w postaci, którą przechowuje przeglądarka — z aktualnymi cenami i dostępnością. */
export function toCartLines(priced: PricedCart): CartLine[] {
  return priced.lines.map((line) => ({
    key: lineKey(line.productId, line.variantId, line.config),
    productId: line.productId,
    variantId: line.variantId,
    config: line.config,
    quantity: line.quantity,
    title: line.title,
    variantName: line.variantName,
    slug: line.slug,
    unitPrice: line.unitPrice,
    imageUrl: line.imageUrl,
    customMade: line.customMade || undefined,
    estimatedSize: line.estimatedSize,
    onSale: line.onSale || undefined,
    deliverySize: line.deliverySize,
    unavailable: line.unavailable || undefined,
  }))
}
