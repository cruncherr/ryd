/**
 * Ceny w bazie są zapisane w złotych (np. 3990 albo 3990.5). Wszystkie obliczenia
 * robimy na groszach (liczby całkowite), żeby uniknąć błędów zaokrągleń.
 */

export function toGrosze(zloty: number): number {
  return Math.round(zloty * 100)
}

export function fromGrosze(grosze: number): number {
  return Math.round(grosze) / 100
}

/** Suma pozycji: cena jednostkowa × ilość, liczona na groszach. */
export function lineTotal(unitPrice: number, quantity: number): number {
  return fromGrosze(toGrosze(unitPrice) * quantity)
}

export function sum(values: number[]): number {
  return fromGrosze(values.reduce((acc, value) => acc + toGrosze(value), 0))
}

const NBSP = '\u00a0'

/**
 * „3 990 zł” dla pełnych złotych, „3 990,50 zł” gdy są grosze.
 * Formatowanie jest napisane ręcznie (bez Intl), żeby serwer i każda przeglądarka
 * dawały identyczny tekst — inaczej React zgłaszałby różnice przy hydracji.
 */
export function formatPLN(zloty: number): string {
  const grosze = toGrosze(zloty)
  const sign = grosze < 0 ? '−' : ''
  const absolute = Math.abs(grosze)
  const whole = Math.floor(absolute / 100)
  const rest = absolute % 100
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)
  const decimals = rest === 0 ? '' : `,${String(rest).padStart(2, '0')}`
  return `${sign}${grouped}${decimals}${NBSP}zł`
}

export type Priced = {
  price: number
  salePrice?: number | null
  /** Początek promocji (ISO). Brak — promocja trwa od zapisania ceny promocyjnej. */
  saleStartsAt?: string | null
  /** Koniec promocji (ISO). Brak — promocja trwa, dopóki ktoś nie usunie ceny promocyjnej. */
  saleEndsAt?: string | null
}

const time = (iso: string | null | undefined): number | null => {
  if (!iso) return null
  const value = new Date(iso).getTime()
  return Number.isFinite(value) ? value : null
}

/** Czy cena promocyjna obowiązuje w danej chwili (jest niższa i mieści się w terminie promocji). */
export function saleActive(product: Priced, now: Date = new Date()): boolean {
  const { price, salePrice } = product
  if (typeof salePrice !== 'number' || salePrice <= 0 || salePrice >= price) return false
  const start = time(product.saleStartsAt)
  const end = time(product.saleEndsAt)
  const at = now.getTime()
  if (start !== null && at < start) return false
  if (end !== null && at >= end) return false
  return true
}

/**
 * Cena, którą klient faktycznie płaci: promocyjna, jeśli jest niższa i trwa termin promocji.
 * Ten sam wynik liczy przeglądarka i serwer — po końcu promocji zamówienie przechodzi już po cenie regularnej.
 */
export function effectivePrice(product: Priced, now: Date = new Date()): number {
  return saleActive(product, now) ? (product.salePrice as number) : product.price
}

export function isOnSale(product: Priced, now: Date = new Date()): boolean {
  return saleActive(product, now)
}

/** Procent obniżki zaokrąglony do pełnych procentów (np. 15 dla −15%). */
export function discountPercent(regular: number, sale: number): number {
  if (regular <= 0 || sale >= regular) return 0
  return Math.round(((regular - sale) / regular) * 100)
}

/** Walidacja pól cenowych w panelu: liczba nieujemna, najwyżej dwa miejsca po przecinku. */
export function isValidAmount(value: unknown): value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return false
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-6
}
