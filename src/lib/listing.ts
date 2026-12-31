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

type Option = { value: string; label: string; test: (product: Product) => boolean }

const range = (value: string, label: string, get: (product: Product) => number | null, min: number, max: number): Option => ({
  value,
  label,
  test: (product) => {
    const amount = get(product)
    return amount !== null && amount >= min && amount < max
  },
})

/** Materac wybiera się po rozmiarze (osobny filtr), więc szerokość dotyczy tylko mebli. */
const width = (product: Product) => (product.sizes?.length ? null : (product.dimensions?.width ?? null))

export const specSays = (product: Product, name: RegExp) =>
  (product.specs ?? []).some((spec) => name.test(spec.label) && !/^(nie|brak)\b/i.test(spec.value.trim()))

export const bedSize = (product: Product, size: number, length: number = 200) =>
  product.sizes?.length
    ? product.sizes.some((item) => item.available !== false && item.width === size && item.length === length)
    : length === 200 && product.dimensions?.sleepWidth === size && Math.abs((product.dimensions?.width ?? 0) - size) <= 60 && !product.sideChoice

const bedOption = ([size, length]: readonly [number, number]): Option => ({ value: `${size}x${length}`, label: `${size} × ${length} cm`, test: (product) => bedSize(product, size, length) })

/** Rozmiary materacy, od najwęższego. */
const MATTRESS_SIZES = [[80, 200], [90, 190], [90, 200], [100, 200], [120, 200], [140, 200], [160, 200], [180, 200], [200, 200], [200, 220]] as const

const kind = (value: string, label: string, pattern: RegExp): Option => ({
  value,
  label,
  test: (product) => (product.specs ?? []).some((spec) => /^rodzaj/i.test(spec.label) && pattern.test(spec.value.trim())),
})

const firmness = (level: string, label: string): Option => ({
  value: level,
  label: `${level.toUpperCase()} ${label}`,
  test: (product) => (product.specs ?? []).some((spec) => /^twardość/i.test(spec.label) && spec.value.toLowerCase().includes(level)),
})

/** Filtry rozwijane. W danej chwili widać tylko te, które mają w liście z czego wybierać. */
export const FACETS = [
  {
    param: 'cena',
    label: 'Cena',
    options: [
      range('do-500', 'do 500 zł', lowestPrice, 0, 500),
      range('500-1000', '500–1000 zł', lowestPrice, 500, 1000),
      range('1000-2500', '1000–2500 zł', lowestPrice, 1000, 2500),
      range('od-2500', 'od 2500 zł', lowestPrice, 2500, Infinity),
    ],
  },
  {
    param: 'szerokosc',
    label: 'Szerokość',
    options: [
      range('do-100', 'do 100 cm', width, 1, 100.5),
      range('100-200', '100–200 cm', width, 100.5, 200),
      range('200-250', '200–250 cm', width, 200, 250),
      range('od-250', 'od 250 cm', width, 250, Infinity),
    ],
  },
  {
    param: 'rodzaj',
    label: 'Rodzaj materaca',
    options: [
      kind('kieszeniowe', 'Kieszeniowe', /^kieszeniowy$/i),
      kind('multipocket', 'Multipocket', /multipocket/i),
      kind('micropocket', 'Micropocket', /micropocket/i),
      kind('piankowe', 'Piankowe', /^piankowy/i),
      kind('lateksowe', 'Lateksowe', /^lateksowy/i),
    ],
  },
  { param: 'materac', label: 'Rozmiar materaca', options: MATTRESS_SIZES.map(bedOption) },
  { param: 'twardosc', label: 'Twardość', options: [firmness('h2', 'średnio miękki'), firmness('h3', 'średnio twardy'), firmness('h4', 'twardy'), firmness('h5', 'bardzo twardy')] },
  {
    param: 'funkcja',
    label: 'Funkcje',
    options: [
      { value: 'spanie', label: 'Funkcja spania', test: (product: Product) => specSays(product, /funkcja spania/i) },
      { value: 'pojemnik', label: 'Pojemnik', test: (product: Product) => specSays(product, /pojemnik/i) },
    ] as Option[],
  },
] as const satisfies ReadonlyArray<{ param: string; label: string; options: Option[] }>

export type FacetParam = (typeof FACETS)[number]['param']

/** Wybrane filtry — dokładnie to, co jest w adresie strony. */
export type ListingState = { filter: ListingFilter; facets: Partial<Record<FacetParam, string>> }

export const NO_FILTERS: ListingState = { filter: null, facets: {} }

type Query = Record<string, string | string[] | undefined>
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

export function parseFilter(value: string | string[] | undefined): ListingFilter {
  return LISTING_FILTERS.find((filter) => filter.value === first(value))?.value ?? null
}

export function parseListing(query: Query): ListingState {
  const facets: ListingState['facets'] = {}
  for (const facet of FACETS) {
    const value = first(query[facet.param])
    if (facet.options.some((option) => option.value === value)) facets[facet.param] = value
  }
  return { filter: parseFilter(query.filtr), facets }
}

const matches = (product: Product, filter: NonNullable<ListingFilter>): boolean =>
  filter === 'promocje' ? isOnSale(product) : product.availability === 'in_stock'

/** Produkty pasujące do wszystkich wybranych filtrów; `skip` pomija jeden z nich (do liczenia opcji). */
export function applyListing(products: Product[], state: ListingState, skip?: FacetParam | 'filtr'): Product[] {
  const tests = FACETS.flatMap((facet) => {
    if (facet.param === skip) return []
    const option = facet.options.find((item) => item.value === state.facets[facet.param])
    return option ? [option.test] : []
  })
  const filter = skip === 'filtr' ? null : state.filter
  return products.filter((product) => (!filter || matches(product, filter)) && tests.every((test) => test(product)))
}

export type FacetView = {
  param: FacetParam
  label: string
  active: string | null
  options: Array<{ value: string; label: string; count: number }>
}

/** Filtry do wyświetlenia: z liczbą produktów przy każdej opcji, bez opcji i filtrów, które nic nie zmieniają. */
export function facetViews(products: Product[], state: ListingState): FacetView[] {
  return FACETS.flatMap((facet) => {
    const active = state.facets[facet.param] ?? null
    // O tym, czy filtr w ogóle ma sens, decyduje cała lista, a nie bieżący wybór — filtry nie znikają pod palcem.
    const useful = facet.options.filter((option) => {
      const count = products.filter(option.test).length
      return count > 0 && count < products.length
    })
    if (useful.length === 0 && !active) return []
    const rest = applyListing(products, state, facet.param)
    const options = facet.options
      .filter((option) => useful.includes(option) || option.value === active)
      .map((option) => ({ value: option.value, label: option.label, count: rest.filter(option.test).length }))
    return [{ param: facet.param, label: facet.label, active, options }]
  })
}

export function filterCounts(products: Product[], state: ListingState = NO_FILTERS): Record<NonNullable<ListingFilter>, number> {
  const rest = applyListing(products, state, 'filtr')
  return {
    promocje: rest.filter((product) => matches(product, 'promocje')).length,
    'od-reki': rest.filter((product) => matches(product, 'od-reki')).length,
  }
}

export function hasFilters(state: ListingState): boolean {
  return state.filter !== null || Object.keys(state.facets).length > 0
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

/** Ile produktów dokłada każde „Pokaż więcej”. Wielokrotność 2 i 3, żeby rzędy siatki były pełne. */
export const PAGE_SIZE = 24

/** Która część listy jest pokazana (`?strona=3` — trzy części naraz, od początku). */
export function parsePage(value: string | string[] | undefined): number {
  const page = Number(first(value))
  return Number.isInteger(page) && page > 1 && page < 100 ? page : 1
}

/** Adres listy z zachowaniem sortowania i filtrów. */
export function listingHref(path: string, params: { sort?: ProductSort; page?: number } & Partial<ListingState>): string {
  const search = new URLSearchParams()
  if (params.filter) search.set('filtr', params.filter)
  for (const facet of FACETS) {
    const value = params.facets?.[facet.param]
    if (value) search.set(facet.param, value)
  }
  if (params.sort && params.sort !== 'domyslnie') search.set('sortuj', params.sort)
  if (params.page && params.page > 1) search.set('strona', String(params.page))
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
