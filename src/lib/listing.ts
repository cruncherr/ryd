import { priceView } from '@/lib/catalog'
import { configOptions, lowestConfiguredPrice } from '@/lib/configurator'
import { isOnSale } from '@/lib/money'
import type { ProductSort } from '@/lib/queries'
import type { RatingSummary } from '@/lib/reviews'
import type { Product } from '@/payload-types'

/** Szybkie filtry listy produktów (parametr `filtr` w adresie). */
export const LISTING_FILTERS = [
  { value: 'promocje', label: 'Promocje' },
  { value: 'od-reki', label: 'Dostępne od ręki' },
] as const

export type ListingFilter = (typeof LISTING_FILTERS)[number]['value'] | null

export function parseFilter(value: string | string[] | undefined): ListingFilter {
  const candidate = Array.isArray(value) ? value[0] : value
  return LISTING_FILTERS.find((filter) => filter.value === candidate)?.value ?? null
}

const matches = (product: Product, filter: NonNullable<ListingFilter>): boolean =>
  filter === 'promocje' ? isOnSale(product) : product.availability === 'in_stock'

export function applyFilter(products: Product[], filter: ListingFilter): Product[] {
  return filter ? products.filter((product) => matches(product, filter)) : products
}

export function filterCounts(products: Product[]): Record<NonNullable<ListingFilter>, number> {
  return {
    promocje: products.filter((product) => matches(product, 'promocje')).length,
    'od-reki': products.filter((product) => matches(product, 'od-reki')).length,
  }
}

/** Najniższa cena, jaką klient zapłaci teraz (z promocją i najtańszą konfiguracją) — do sortowania po cenie. */
function lowestPrice(product: Product): number {
  return lowestConfiguredPrice(priceView(product).current, configOptions(product))
}

/** Sortowanie po cenie według ceny faktycznie płaconej (baza zna tylko cenę regularną). */
export function sortByPrice(products: Product[], sort: ProductSort): Product[] {
  if (sort !== 'cena-rosnaco' && sort !== 'cena-malejaco') return products
  const direction = sort === 'cena-rosnaco' ? 1 : -1
  return [...products].sort((a, b) => (lowestPrice(a) - lowestPrice(b)) * direction || a.title.localeCompare(b.title, 'pl'))
}

/** Adres listy z zachowaniem sortowania i filtra. */
export function listingHref(path: string, params: { sort?: ProductSort; filter?: ListingFilter }): string {
  const search = new URLSearchParams()
  if (params.filter) search.set('filtr', params.filter)
  if (params.sort && params.sort !== 'domyslnie') search.set('sortuj', params.sort)
  const query = search.toString()
  return query ? `${path}?${query}` : path
}

/**
 * Sortowanie wybrane przez klienta, które liczy sklep (cena po obniżce, ocena klientów).
 * Przy „najlepiej ocenianych” liczy się średnia, a przy równej — liczba opinii; produkty bez opinii są na końcu.
 */
export function sortProducts(products: Product[], sort: ProductSort, ratings: Map<number, RatingSummary>): Product[] {
  if (sort !== 'ocena') return sortByPrice(products, sort)
  const score = (product: Product) => ratings.get(product.id) ?? { average: 0, count: 0 }
  return [...products].sort((a, b) => score(b).average - score(a).average || score(b).count - score(a).count)
}
