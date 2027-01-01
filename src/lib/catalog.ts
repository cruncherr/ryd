import type { DeliverySize } from '@/lib/constants'
import { effectivePrice, isOnSale } from '@/lib/money'
import { lowestPriceBefore, reductionStart } from '@/lib/priceHistory'
import type { Category, Media, Product } from '@/payload-types'

/**
 * Pomocnicze funkcje do pracy z produktem po stronie sklepu: zdjęcia, warianty, ceny.
 * Pola relacji z bazy mogą być samym identyfikatorem albo pełnym obiektem — tu je porządkujemy.
 */

export type Variant = NonNullable<Product['variants']>[number]

export function asMedia(value: number | Media | null | undefined): Media | null {
  return value && typeof value === 'object' ? value : null
}

export function asCategory(value: number | Category | null | undefined): Category | null {
  return value && typeof value === 'object' ? value : null
}

/** Gabaryt dostawy wynika z kategorii; bez kategorii liczymy jak duży mebel. */
export const deliverySizeOf = (product: Pick<Product, 'category'>): DeliverySize => asCategory(product.category)?.deliverySize ?? 'large'

export function variantImages(variant: Variant | undefined): Media[] {
  if (!variant?.images) return []
  return variant.images.map((image) => asMedia(image)).filter((image): image is Media => Boolean(image?.url))
}

export function availableVariants(product: Product): Variant[] {
  const variants = product.variants ?? []
  const available = variants.filter((variant) => variant.available !== false)
  return available.length > 0 ? available : variants
}

export function defaultVariant(product: Product): Variant | undefined {
  return availableVariants(product)[0]
}

export function primaryImage(product: Product): Media | null {
  return variantImages(defaultVariant(product))[0] ?? null
}

export function secondaryImage(product: Product): Media | null {
  return variantImages(defaultVariant(product))[1] ?? null
}

/** Zdjęcie kategorii: z panelu, a gdy go nie ma — pierwszego produktu z tej kategorii. */
export function categoryImage(category: Pick<Category, 'id' | 'image'>, products: Product[]): Media | null {
  const own = asMedia(category.image)
  if (own?.url) return own
  for (const product of products) {
    if (asCategory(product.category)?.id !== category.id) continue
    const image = primaryImage(product)
    if (image) return image
  }
  return null
}

export function imageAlt(media: Media | null, fallback: string): string {
  return media?.alt?.trim() || fallback
}

export type PriceView = {
  /** Cena, którą płaci klient. */
  current: number
  /** Cena regularna (przekreślona), tylko gdy trwa promocja. */
  regular: number | null
  /** Najniższa cena z 30 dni przed obniżką — wymagana przy każdej promocji. */
  lowest30: number | null
  /** Koniec trwającej promocji (ISO) — do licznika „promocja kończy się za…”. */
  saleEndsAt?: string | null
}

export function priceView(
  product: Pick<Product, 'price' | 'salePrice' | 'saleStartsAt' | 'saleEndsAt' | 'priceHistory'>,
  now: Date = new Date(),
): PriceView {
  const current = effectivePrice(product, now)
  if (!isOnSale(product, now)) return { current, regular: null, lowest30: null, saleEndsAt: null }

  // Najniższa cena z 30 dni przed początkiem obniżki (dyrektywa Omnibus), z historii cen produktu.
  const start = reductionStart(product.priceHistory, current, product.saleStartsAt, now)
  const lowest = lowestPriceBefore(product.priceHistory, start)
  return {
    current,
    regular: product.price,
    // Gdy produkt nie ma wcześniejszej historii, punktem odniesienia jest cena regularna.
    lowest30: Math.min(lowest ?? product.price, product.price),
    saleEndsAt: product.saleEndsAt ?? null,
  }
}

/** Kategorie, w których nikt rozsądny nie kupi w ciemno: bez szerokości i głębokości mebel czeka na wymiary. */
const MEASURED = new Set(['sofy', 'narozniki', 'fotele', 'lozka', 'krzesla', 'stoliki-i-stoly', 'pufy', 'lawki'])

type Sellable = Pick<Product, 'availability' | 'dimensions' | 'sizes' | 'category'>

/** Mebel jest w sklepie, ale nie ma jeszcze wymiarów — widać go i jego cenę, a zamówić można po ich wpisaniu. */
export function awaitsDimensions(product: Pick<Sellable, 'dimensions' | 'sizes' | 'category'>): boolean {
  if (product.sizes?.length || (product.dimensions?.width && product.dimensions.depth)) return false
  return MEASURED.has(asCategory(product.category)?.slug ?? '')
}

export function isPurchasable(product: Sellable): boolean {
  return product.availability !== 'unavailable' && !awaitsDimensions(product)
}

export function articlePath(article: { slug: string }): string {
  return `/poradnik/${article.slug}`
}

export function productPath(product: Pick<Product, 'slug'>): string {
  return `/produkt/${product.slug}`
}

export function categoryPath(category: Pick<Category, 'slug'>): string {
  return `/sklep/${category.slug}`
}

/** Widoki do pokazu funkcji (zakładka „Zdjęcia i kolory → Pokaz funkcji” w panelu). */
export function functionViews(product: Product): Array<{
  id: string
  label: string
  caption: string | null
  imageUrl: string
  alt: string
}> {
  return (product.functionViews ?? []).flatMap((view, index) => {
    const media = asMedia(view.image)
    if (!media?.url) return []
    return [
      {
        id: view.id ?? String(index),
        label: view.label,
        caption: view.caption ?? null,
        imageUrl: media.url,
        alt: media.alt?.trim() || `${product.title} — ${view.label}`,
      },
    ]
  })
}
