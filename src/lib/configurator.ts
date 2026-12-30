import { FABRIC_FEATURES, FABRIC_TYPES, labelOf, type FabricFeature, type FabricType, type Side } from '@/lib/constants'
import { fromGrosze, toGrosze } from '@/lib/money'
import type { Fabric, Media, Product } from '@/payload-types'

/**
 * Konfigurator: tkanina z kolorem, nóżki i strona szezlonga, a przy materacu — gotowy rozmiar z listy.
 * Mebel ma jeden, standardowy wymiar (zakładka „Opis i wymiary”).
 * Te same funkcje liczą cenę w przeglądarce (na żywo, przy każdym kliknięciu) i na serwerze
 * (ostatecznie, przy zamówieniu) — dzięki temu klient zawsze widzi kwotę, którą zapłaci.
 */

/** Wybór klienta. Brak pola = wartość domyślna. */
export type LineConfig = {
  fabric?: number
  color?: string
  legs?: string
  side?: Side
  /** Rozmiar materaca. Nie `size`: tak nazywało się pole w dawnych koszykach klientów. */
  mattress?: string
}

export type FabricColorOption = {
  id: string
  name: string
  code: string | null
  swatchColor: string
  available: boolean
  /** Próbka faktury (kwadratowe zbliżenie) — kółka kolorów i próbnik. */
  imageUrl: string | null
  /** Większe zdjęcie tkaniny — duży podgląd. */
  photoUrl: string | null
}

export type FabricOption = {
  id: number
  name: string
  type: FabricType
  typeLabel: string
  surchargePercent: number
  description: string | null
  features: Array<{ value: FabricFeature; label: string }>
  composition: string | null
  martindale: number | null
  supplier: string | null
  weight: string | null
  datasheetUrl: string | null
  colors: FabricColorOption[]
}

export type LegOption = {
  id: string
  name: string
  swatchColor: string
  priceDelta: number
}

/** Rozmiar materaca z listy producenta. Dopłata liczy się od ceny produktu, czyli najmniejszego rozmiaru. */
export type SizeOption = {
  id: string
  name: string
  width: number
  length: number
  /** Wysokość, gdy klient ma ją do wyboru; `null`, gdy cały model ma jedną. */
  height: number | null
  priceDelta: number
  available: boolean
}

export type ConfigOptions = {
  fabrics: FabricOption[]
  /** Rozmiary do wyboru; puste przy meblach w jednym, stałym wymiarze. */
  sizes?: SizeOption[]
  legs: LegOption[]
  sideChoice: boolean
  defaultSide: Side
  /**
   * Mebel można zamówić w kolorze ze zdjęć, którego nie ma w próbniku: taki wybór to brak tkaniny w konfiguracji,
   * a konkretny kolor wskazuje zestaw zdjęć (wariant).
   */
  photoColor?: boolean
}

const asNumber = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null)

const mediaUrl = (value: number | Media | null | undefined, size: 'thumbnail' | 'full' = 'thumbnail'): string | null =>
  value && typeof value === 'object' ? ((size === 'thumbnail' ? value.sizes?.thumbnail?.url : null) ?? value.url ?? null) : null

export function fabricOption(fabric: Fabric): FabricOption {
  return {
    id: fabric.id,
    name: fabric.name,
    type: fabric.type,
    typeLabel: labelOf(FABRIC_TYPES, fabric.type),
    surchargePercent: Math.max(0, Math.min(100, fabric.surchargePercent ?? 0)),
    description: fabric.description?.trim() || null,
    features: (fabric.features ?? []).map((value) => ({ value, label: labelOf(FABRIC_FEATURES, value) })),
    composition: fabric.composition?.trim() || null,
    martindale: asNumber(fabric.martindale),
    supplier: fabric.supplier?.trim() || null,
    weight: fabric.weight?.trim() || null,
    datasheetUrl: fabric.datasheetUrl && /^https?:\/\//.test(fabric.datasheetUrl) ? fabric.datasheetUrl : null,
    colors: (fabric.colors ?? []).map((color, index) => ({
      id: color.id ?? String(index),
      name: color.name,
      code: color.code?.trim() || null,
      swatchColor: color.swatchColor,
      available: color.available !== false,
      imageUrl: mediaUrl(color.image),
      photoUrl: mediaUrl(color.photo, 'full'),
    })),
  }
}

const comma = (value: number): string => String(value).replace('.', ',')

/** Szerokość i długość: „160 × 200 cm”. */
export const areaName = (size: { width: number; length: number }): string => `${comma(size.width)} × ${comma(size.length)} cm`

/** Pełna nazwa rozmiaru, z wysokością, jeśli jest do wyboru: „160 × 200 cm, wysokość 28 cm”. */
export const sizeName = (size: { width: number; length: number; height?: number | null }): string =>
  areaName(size) + (size.height ? `, wysokość ${comma(size.height)} cm` : '')

/** Ten sam rozmiar powierzchni spania, np. „160x200” — bez względu na wysokość materaca. */
export const areaId = (size: { width: number; length: number }): string => `${size.width}x${size.length}`

/** Rozmiar wskazany w adresie albo filtrze: dokładny („160x200x28”) lub najniższa wysokość danej powierzchni („160x200”). */
export const findSize = (options: Pick<ConfigOptions, 'sizes'>, id: string | null | undefined): SizeOption | undefined =>
  id ? options.sizes?.find((size) => size.available && (size.id === id || areaId(size) === id)) : undefined

/** Opcje konfiguratora zapisane w produkcie (zakładka „Konfiguracja” w panelu). */
export function configOptions(product: Product): ConfigOptions {
  const fabrics = (product.fabrics ?? [])
    .filter((fabric): fabric is Fabric => typeof fabric === 'object' && fabric !== null && fabric.active !== false)
    .map(fabricOption)
    .filter((fabric) => fabric.colors.some((color) => color.available))

  return {
    fabrics,
    // Rozmiar rozpoznajemy po wymiarze, a nie po wierszu z panelu — koszyki klientów przetrwają porządki na liście.
    sizes: (product.sizes ?? []).map((size) => ({
      id: areaId(size) + (size.height ? `x${size.height}` : ''),
      name: sizeName(size),
      width: size.width,
      length: size.length,
      height: size.height ?? null,
      priceDelta: typeof size.priceDelta === 'number' ? size.priceDelta : 0,
      available: size.available !== false,
    })),
    legs: (product.legs ?? []).map((leg, index) => ({
      id: leg.id ?? String(index),
      name: leg.name,
      swatchColor: leg.swatchColor,
      priceDelta: typeof leg.priceDelta === 'number' ? leg.priceDelta : 0,
    })),
    sideChoice: Boolean(product.sideChoice),
    defaultSide: product.defaultSide === 'left' ? 'left' : 'right',
    photoColor: fabrics.length > 0 && (product.variants ?? []).some((variant) => variant.available !== false && !variant.fabricLink),
  }
}

export function hasConfigurator(options: ConfigOptions): boolean {
  return options.fabrics.length > 0 || Boolean(options.sizes?.length) || options.legs.length > 1 || options.sideChoice
}

export type ResolvedConfig = {
  fabric: FabricOption | null
  color: FabricColorOption | null
  legs: LegOption | null
  side: Side | null
  size?: SizeOption | null
}

const firstAvailableColor = (fabric: FabricOption): FabricColorOption | null =>
  fabric.colors.find((color) => color.available) ?? null

/**
 * Zamienia wybór klienta na konkretne opcje. Brakujące pola dostają wartości domyślne,
 * a wskazanie czegoś, czego już nie ma (np. wycofanego koloru), daje `null` — taka pozycja
 * nie może trafić do zamówienia, bo klient zamawiałby coś innego, niż wybrał.
 */
export function resolveConfig(options: ConfigOptions, config: LineConfig | undefined): ResolvedConfig | null {
  const chosen = config ?? {}

  let fabric: FabricOption | null = null
  let color: FabricColorOption | null = null
  if (options.fabrics.length > 0 && !(options.photoColor && chosen.fabric === undefined)) {
    fabric = chosen.fabric !== undefined ? (options.fabrics.find((item) => item.id === chosen.fabric) ?? null) : (options.fabrics[0] ?? null)
    if (!fabric) return null
    color = chosen.color ? (fabric.colors.find((item) => item.id === chosen.color) ?? null) : firstAvailableColor(fabric)
    if (!color || !color.available) return null
  }

  let legs: LegOption | null = null
  if (options.legs.length > 0) {
    legs = chosen.legs ? (options.legs.find((item) => item.id === chosen.legs) ?? null) : (options.legs[0] ?? null)
    if (!legs) return null
  }

  let side: Side | null = null
  if (options.sideChoice) {
    side = chosen.side === 'left' || chosen.side === 'right' ? chosen.side : options.defaultSide
  }

  let size: SizeOption | null = null
  if (options.sizes?.length) {
    size = (chosen.mattress ? options.sizes.find((item) => item.id === chosen.mattress) : options.sizes.find((item) => item.available)) ?? null
    if (!size?.available) return null
  }

  return { fabric, color, legs, side, size }
}

/** Wybór zapisany w koszyku — zawsze kompletny, żeby ta sama konfiguracja miała ten sam zapis. */
export function toLineConfig(resolved: ResolvedConfig): LineConfig {
  const config: LineConfig = {}
  if (resolved.fabric) config.fabric = resolved.fabric.id
  if (resolved.color) config.color = resolved.color.id
  if (resolved.legs) config.legs = resolved.legs.id
  if (resolved.side) config.side = resolved.side
  if (resolved.size) config.mattress = resolved.size.id
  return config
}

/** Krótki, stały zapis konfiguracji — rozróżnia pozycje koszyka z tym samym produktem. */
export function configKey(config: LineConfig | undefined): string {
  if (!config) return ''
  return [
    config.fabric !== undefined ? `f=${config.fabric}` : '',
    config.color ? `c=${config.color}` : '',
    config.legs ? `l=${config.legs}` : '',
    config.side ? `d=${config.side}` : '',
    config.mattress ? `m=${config.mattress}` : '',
  ]
    .filter(Boolean)
    .join('|')
}

export function lineKey(productId: number, variantId: string, config: LineConfig | undefined): string {
  return `${productId}:${variantId}:${configKey(config)}`
}

/** Dopłata za tkaninę w złotych — procent od ceny mebla, zaokrąglony do pełnych 10 zł. */
export function fabricSurcharge(base: number, surchargePercent: number): number {
  if (surchargePercent <= 0) return 0
  return Math.round((base * surchargePercent) / 100 / 10) * 10
}

/**
 * Cena mebla w danej konfiguracji: cena podstawowa (regularna albo promocyjna) + procent za tkaninę
 * + dopłata za nóżki albo rozmiar.
 */
export function configuredPrice(base: number, resolved: ResolvedConfig | null): number {
  if (!resolved) return base
  const surcharge = fabricSurcharge(base, resolved.fabric?.surchargePercent ?? 0)
  return fromGrosze(toGrosze(base) + toGrosze(surcharge) + toGrosze(resolved.legs?.priceDelta ?? 0) + toGrosze(resolved.size?.priceDelta ?? 0))
}

/** Dopłaty wszystkich wersji mebla; kolor ze zdjęć spoza próbnika jest zawsze w cenie podstawowej. */
const surcharges = (options: ConfigOptions): number[] => [
  ...(options.photoColor ? [0] : []),
  ...options.fabrics.map((fabric) => fabric.surchargePercent),
]

/** Rozmiary, które da się kupić; gdy nie ma żadnego — wszystkie, żeby karta produktu miała jakąś cenę. */
const pricedSizes = (options: ConfigOptions): SizeOption[] => {
  const sizes = options.sizes ?? []
  const available = sizes.filter((size) => size.available)
  return available.length > 0 ? available : sizes
}

/** Najniższa możliwa cena modelu — do napisu „od … zł” na liście produktów. */
export function lowestConfiguredPrice(base: number, options: ConfigOptions): number {
  const minPercent = options.fabrics.length > 0 ? Math.min(...surcharges(options)) : 0
  const minLegs = options.legs.length > 0 ? Math.min(...options.legs.map((leg) => leg.priceDelta)) : 0
  const sizes = pricedSizes(options)
  const minSize = sizes.length > 0 ? Math.min(...sizes.map((size) => size.priceDelta)) : 0
  return fromGrosze(toGrosze(base) + toGrosze(fabricSurcharge(base, minPercent)) + toGrosze(minLegs) + toGrosze(minSize))
}

/** Czy cena modelu zależy od wyboru klienta (wtedy na liście pokazujemy „od … zł”). */
export function priceVaries(options: ConfigOptions): boolean {
  return (
    new Set(surcharges(options)).size > 1 ||
    new Set(options.legs.map((leg) => leg.priceDelta)).size > 1 ||
    new Set(pricedSizes(options).map((size) => size.priceDelta)).size > 1
  )
}

export const sideText = (side: Side): string => (side === 'left' ? 'po lewej stronie' : 'po prawej stronie')

const COVER = /^pokrowiec\s+/i

/** Wersje, których nazwy zaczynają się od słowa „Pokrowiec”, to wybór pokrowca, a pozostałe — koloru. */
export const versionLabel = (name: string): { label: 'Pokrowiec' | 'Kolor'; value: string } =>
  COVER.test(name) ? { label: 'Pokrowiec', value: name.replace(COVER, '') } : { label: 'Kolor', value: name }

/** Nazwa wersji do opisu zamówienia: materac z jednym pokrowcem nie ma czego wybierać, więc wystarczy rozmiar. */
export const versionName = (resolved: ResolvedConfig | null, variants: ReadonlyArray<unknown> | null | undefined, name: string | undefined): string =>
  resolved?.size && (variants?.length ?? 0) < 2 ? '' : (name ?? '')

/** Opis konfiguracji do koszyka, zamówienia, e-maili i panelu. `photoName` — kolor ze zdjęć, gdy klient nie wybrał tkaniny. */
export function configSummary(resolved: ResolvedConfig | null, photoName?: string): Array<{ label: string; value: string }> {
  if (!resolved) return []
  const rows: Array<{ label: string; value: string }> = []
  if (resolved.size) rows.push({ label: 'Rozmiar', value: resolved.size.name })
  if (!resolved.fabric && photoName) rows.push(resolved.size ? versionLabel(photoName) : { label: 'Kolor', value: `${photoName} (jak na zdjęciach)` })
  if (resolved.fabric) rows.push({ label: 'Tkanina', value: `${resolved.fabric.name} (${resolved.fabric.typeLabel.toLowerCase()})` })
  if (resolved.color) rows.push({ label: 'Kolor', value: [resolved.color.name, resolved.color.code].filter(Boolean).join(' ') })
  if (resolved.legs) rows.push({ label: 'Nóżki', value: resolved.legs.name })
  if (resolved.side) rows.push({ label: 'Szezlong', value: sideText(resolved.side) })
  return rows
}

/**
 * Jedna linijka pod nazwą produktu w koszyku: „Magic Velvet, 2225 · szezlong po lewej”.
 * Bez tkaniny z próbnika w jej miejsce wchodzi nazwa koloru ze zdjęć (`photoName`).
 */
export function configLine(resolved: ResolvedConfig | null, photoName = ''): string {
  if (!resolved) return photoName
  return [
    resolved.size?.name ?? '',
    resolved.fabric && resolved.color ? `${resolved.fabric.name}, ${[resolved.color.name, resolved.color.code].filter(Boolean).join(' ')}` : photoName,
    resolved.legs ? `nóżki: ${resolved.legs.name.toLowerCase()}` : '',
    resolved.side ? `szezlong ${sideText(resolved.side).replace(' stronie', '')}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

const normalize = (value: string) => value.trim().toLocaleLowerCase('pl')

/**
 * Zdjęcia mebla w wybranym kolorze: wariant z zakładki „Zdjęcia i kolory”, który wskazuje tę tkaninę
 * i ma tę samą nazwę koloru. Gdy takich zdjęć nie ma, sklep pokazuje zdjęcia domyślne z dopiskiem.
 */
export function matchingVariantIndex(
  variants: Array<{ fabricLinkId: number | null; name: string }>,
  fabricId: number | null | undefined,
  colorName: string | null | undefined,
): number {
  if (fabricId === null || fabricId === undefined || !colorName) return -1
  return variants.findIndex((variant) => variant.fabricLinkId === fabricId && normalize(variant.name) === normalize(colorName))
}

type PhotoVariant = { fabricLinkId: number | null; name: string }

/** Zestawy zdjęć produktu w postaci potrzebnej do porównania z wybraną tkaniną. */
export function photoVariants(product: Pick<Product, 'variants'>): PhotoVariant[] {
  return (product.variants ?? []).map((variant) => ({
    fabricLinkId: typeof variant.fabricLink === 'object' ? (variant.fabricLink?.id ?? null) : (variant.fabricLink ?? null),
    name: variant.name,
  }))
}

/**
 * Czy mebel powstaje na indywidualne zamówienie: w tkaninie z próbnika innej niż ta ze zdjęć.
 * Takiego mebla klient nie może zwrócić bez podania przyczyny (§6 regulaminu), więc uprzedzamy o tym
 * na stronie produktu, w koszyku i przy składaniu zamówienia. Kolor ze zdjęć to wersja standardowa.
 */
export function isCustomMade(resolved: Pick<ResolvedConfig, 'fabric' | 'color'> | null, variants: PhotoVariant[]): boolean {
  if (!resolved?.fabric) return false
  return matchingVariantIndex(variants, resolved.fabric.id, resolved.color?.name) < 0
}

/** Kolor ze zdjęć, jeśli wskazuje tkaninę z próbnika — wersja standardowa mebla i pierwszy wybór na stronie. */
export function photoConfig(options: ConfigOptions, photo: PhotoVariant | undefined): LineConfig {
  const fabric = options.fabrics.find((item) => item.id === photo?.fabricLinkId)
  const color = fabric?.colors.find((item) => item.available && normalize(item.name) === normalize(photo?.name ?? ''))
  return fabric && color ? { fabric: fabric.id, color: color.id } : {}
}

/**
 * Cena, którą klient widzi po wejściu na stronę produktu: kolor ze zdjęć razem z dopłatą za jego tkaninę.
 * Tę samą kwotę podajemy wyszukiwarkom i porównywarkom — inna niż na stronie byłaby wprowadzaniem w błąd.
 */
export function shownPrice(product: Product, base: number): number {
  const options = configOptions(product)
  const index = Math.max((product.variants ?? []).findIndex((variant) => variant.available !== false), 0)
  return configuredPrice(base, resolveConfig(options, photoConfig(options, photoVariants(product)[index])) ?? resolveConfig(options, {}))
}

/** Adres strony produktu z wybranym rozmiarem materaca. */
export const sizeQuery = (size: Pick<SizeOption, 'id'>): string => `?rozmiar=${size.id}`

/** Powierzchnia spania wybranego produktu: rozmiar materaca albo miejsce na materac w łóżku. */
export type SleepSize = { width: number; length: number }

/** Rozmiar materaca pasujący do łóżka; `null`, gdy materac nie ma takiego w sprzedaży. */
export const sizeFor = (options: ConfigOptions, sleep: SleepSize): SizeOption | null =>
  options.sizes?.find((size) => size.available && size.width === sleep.width && size.length === sleep.length) ?? null

/**
 * Tkanina produktu dobieranego do kompletu: ta sama, co w wybranym meblu (`follow`), a gdy to niemożliwe — kolor ze zdjęć.
 * Bez wyraźnego życzenia klienta (`follow` = null) powtarzamy tkaninę tylko wtedy, gdy produkt ma w niej zdjęcia
 * albo wybrany mebel i tak jest szyty na zamówienie.
 */
export function configForMatch(
  options: ConfigOptions,
  photos: PhotoVariant[],
  source: { fabric?: number; color?: string; customMade?: boolean; sleep?: SleepSize | null },
  follow: boolean | null = null,
): LineConfig {
  const size = source.sleep ? sizeFor(options, source.sleep) : null
  const sized = size ? { mattress: size.id } : {}
  const fabric = options.fabrics.find((item) => item.id === source.fabric)
  const color = fabric?.colors.find((item) => item.id === source.color && item.available)
  if (fabric && color && (follow ?? (source.customMade || matchingVariantIndex(photos, fabric.id, color.name) >= 0))) {
    return { fabric: fabric.id, color: color.id, ...sized }
  }
  return { ...photoConfig(options, photos.find((photo) => photoConfig(options, photo).fabric !== undefined)), ...sized }
}
