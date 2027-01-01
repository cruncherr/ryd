import { asCategory } from '@/lib/catalog'
import { areaId, areaName } from '@/lib/configurator'
import { isMattress } from '@/lib/matching'
import type { Product } from '@/payload-types'

/** Dane o meblu pokazywane w „Szczegółach” i na karcie produktu. Czego nie ma w panelu, tego nie pokazujemy. */

export type InfoRow = { label: string; value: string }

/** „Ok.” przy wymiarach, których nikt jeszcze nie zmierzył: klient wie o tym przed zakupem, a sklep potwierdza je przed realizacją. */
export const ESTIMATED_NOTE = 'Wymiary z „ok.” są orientacyjne. Dokładne potwierdzimy z Tobą przed realizacją. Jeśli nie będą pasować, anulujesz zamówienie bez kosztów.'

export const isEstimated = (product: Partial<Pick<Product, 'dimensions'>>): boolean => Boolean(product.dimensions?.estimated && product.dimensions.width)

/** Do zamówienia i na listę w warsztacie: „ok. 260 × 190 × 90 cm, do potwierdzenia przed realizacją”. */
export function estimatedRows(product: Shape): InfoRow[] {
  const [row] = keyDimensions(product)
  return isEstimated(product) && row ? [{ label: 'Wymiary', value: `${row.value}, do potwierdzenia przed realizacją` }] : []
}

/** To samo na zamówieniu: klient ma orientacyjne wymiary także w potwierdzeniu i e-mailu. */
export function orderedSize(item: { configuration?: Array<{ label: string; value: string }> | null }): string {
  const row = item.configuration?.find(({ label, value }) => label === 'Wymiary' && value.startsWith('ok. '))
  return row ? `wymiary ${row.value}` : ''
}

const number = (value: number) => String(value).replace('.', ',')
const cm = (value: number) => `${number(value)} cm`

type Heights = Partial<Pick<Product, 'sizes' | 'dimensions'>>

/** Wysokości, w jakich można kupić materac: wybierane razem z rozmiarem albo jedna dla całego modelu. */
export function mattressHeights(product: Heights): number[] {
  const chosen = (product.sizes ?? []).filter((size) => size.available !== false).flatMap((size) => size.height ?? [])
  const heights = chosen.length > 0 ? chosen : [product.dimensions?.height ?? 0]
  return [...new Set(heights)].filter((height) => height > 0).sort((a, b) => a - b)
}

const either = (values: string[]) => (values.length > 1 ? `${values.slice(0, -1).join(', ')} lub ${values.at(-1)}` : (values[0] ?? ''))

/** Na karcie produktu: „wysokość 22 lub 28 cm”. */
export function heightText(product: Heights): string | null {
  const heights = mattressHeights(product)
  return heights.length > 0 ? `wysokość ${either(heights.map(number))} cm` : null
}

type Shape = Pick<Product, 'dimensions' | 'sideChoice'> & Partial<Pick<Product, 'sizes' | 'specs'>>

/** Łóżko: rama jest tylko trochę większa od materaca i nie ma szezlonga — po tym je poznajemy, bez osobnego pola w panelu. */
export function isBed(product: Shape): boolean {
  const size = product.dimensions
  if (!size?.width || !size.depth || !size.sleepWidth || !size.sleepLength || isMattress(product)) return false
  if (size.bodyDepth || size.chaiseWidth || product.sideChoice) return false
  const fits = (outer: number, mattress: number) => outer >= mattress && outer - mattress <= 60
  return fits(size.width, size.sleepWidth) && fits(size.depth, size.sleepLength)
}

/** „160 × 200” — materac, pod który zrobione jest łóżko. Na liście to pierwsze pytanie klienta. */
export function bedMattress(product: Shape): string | null {
  const size = product.dimensions
  return isBed(product) ? `${number(size?.sleepWidth ?? 0)}\u00a0×\u00a0${number(size?.sleepLength ?? 0)}` : null
}

const heightRows = (product: Heights): InfoRow[] => {
  const heights = mattressHeights(product)
  return heights.length > 0 ? [{ label: 'Wysokość', value: `${either(heights.map(number))} cm` }] : []
}

/** Najważniejsze wymiary przy cenie: gabaryty i miejsce do spania. */
export function keyDimensions(product: Shape): InfoRow[] {
  const size = product.dimensions
  // Rozmiar materaca (i wysokość, jeśli jest ich kilka) klient wybiera niżej — przy cenie zostaje to, co wspólne.
  if (product.sizes?.length) {
    const level = [...new Set((product.specs ?? []).filter((spec) => /^twardość/i.test(spec.label)).flatMap((spec) => spec.value.match(/H[1-5]/g) ?? []))]
    return [...(mattressHeights(product).length > 1 ? [] : heightRows(product)), ...(level.length > 0 ? [{ label: 'Twardość', value: level.join(' i ') }] : [])]
  }
  if (!size?.width || !size.depth) return []
  const join = (...values: number[]) => `${values.map(number).join(' × ')} cm`
  const lying = isBed(product) || isMattress(product)
  const about = size.estimated ? 'ok. ' : ''
  const rows = [{ label: lying ? 'Szer. × dł. × wys.' : 'Szer. × gł. × wys.', value: about + join(size.width, size.depth, ...(size.height ? [size.height] : [])) }]
  if (!size.height) rows[0]!.label = lying ? 'Szer. × dł.' : 'Szer. × gł.'
  if (size.sleepWidth && size.sleepLength && !isMattress(product)) {
    // Łóżko robimy pod konkretny materac, więc jego rozmiar jest pewny także wtedy, gdy ramy nikt jeszcze nie zmierzył.
    rows.push(isBed(product) ? { label: 'Materac', value: join(size.sleepWidth, size.sleepLength) } : { label: 'Miejsce do spania', value: about + join(size.sleepWidth, size.sleepLength) })
  }
  return rows
}

export type FurnitureKind = 'bed' | 'mattress' | 'other'

export const furnitureKind = (product: Shape): FurnitureKind =>
  isMattress(product) ? 'mattress' : isBed(product) ? 'bed' : 'other'

/** Wszystkie wymiary: najpierw całego mebla, potem jego elementów (te mogą być orientacyjne — „ok.”). */
export function dimensionRows(dimensions: Product['dimensions'], kind: FurnitureKind = 'other', sizes?: Product['sizes']): InfoRow[] {
  if (sizes?.length) {
    const areas = new Map(sizes.filter((size) => size.available !== false).map((size) => [areaId(size), areaName(size)]))
    return [
      ...heightRows({ dimensions, sizes }),
      { label: 'Rozmiary', value: [...areas.values()].map((name) => name.replaceAll(' ', '\u00a0')).join(', ') || 'chwilowo niedostępne' },
    ]
  }
  if (!dimensions) return []
  const bed = kind === 'bed'
  const rows: InfoRow[] = []
  const add = (label: string, value: number | null | undefined, prefix = '') => {
    if (typeof value === 'number' && value > 0) rows.push({ label, value: `${prefix}${cm(value)}` })
  }
  const overall = dimensions.estimated ? 'ok. ' : ''
  add('Szerokość', dimensions.width, overall)
  add(kind === 'other' ? 'Głębokość' : 'Długość', dimensions.depth, overall)
  add(bed ? 'Wysokość zagłówka' : 'Wysokość', dimensions.height, overall)
  if (dimensions.sleepWidth && dimensions.sleepLength && kind !== 'mattress') {
    rows.push({
      label: bed ? 'Rozmiar materaca' : 'Powierzchnia spania',
      value: `${bed ? '' : overall}${number(dimensions.sleepWidth)} × ${cm(dimensions.sleepLength)}`,
    })
  }
  const about = dimensions.approximate || dimensions.estimated ? 'ok. ' : ''
  add('Wysokość siedziska', dimensions.seatHeight, about)
  add('Głębokość siedziska', dimensions.seatDepth, about)
  add('Głębokość bez szezlonga', dimensions.bodyDepth, about)
  add('Szerokość szezlonga', dimensions.chaiseWidth, about)
  add('Szerokość boku', dimensions.armWidth, about)
  add('Wysokość boku', dimensions.armHeight, about)
  add('Wysokość nóżek', dimensions.legHeight, about)
  return rows
}

export type DrawingSize = {
  width: number
  depth: number
  height?: number | null
  bodyDepth?: number | null
  chaiseWidth?: number | null
  seatHeight?: number | null
  armWidth?: number | null
  armHeight?: number | null
  legHeight?: number | null
  /** Wymiary elementów są orientacyjne. */
  approximate?: boolean | null
  /** Orientacyjne są także wymiary całego mebla. */
  estimated?: boolean | null
}

/** Szkic rysujemy dla sof, narożników i łóżek — krzesło czy stolik wyglądałyby na nim jak sofa. */
export function drawingSize(product: Shape & Pick<Product, 'category'>): DrawingSize | null {
  const { dimensions } = product
  if (!dimensions?.width || !dimensions.depth || isMattress(product)) return null
  const slug = asCategory(product.category)?.slug ?? ''
  const drawable = Boolean(dimensions.sleepWidth || dimensions.bodyDepth || product.sideChoice) || ['sofy', 'narozniki', 'lozka'].includes(slug)
  if (!drawable) return null
  const { width, depth, height, bodyDepth, chaiseWidth, seatHeight, armWidth, armHeight, legHeight, approximate, estimated } = dimensions
  return { width, depth, height, bodyDepth, chaiseWidth, seatHeight, armWidth, armHeight, legHeight, approximate, estimated }
}

/** Widok z przodu ma sens dopiero wtedy, gdy znamy wysokość mebla, siedziska i boków. */
export const hasFrontView = (size: DrawingSize): boolean => Boolean(size.height && size.seatHeight && size.armHeight && size.armWidth)

export type FillingRow = { part: string; material: string; density: string | null }

/** Tabela wypełnienia: element, rodzaj, gęstość. */
export function fillingRows(product: Pick<Product, 'fillings'>): FillingRow[] {
  return (product.fillings ?? []).flatMap((row) => {
    const part = row.part?.trim()
    const material = row.material?.trim()
    if (!part || !material) return []
    return [{ part, material, density: typeof row.density === 'number' && row.density > 0 ? `${number(row.density)} kg/m³` : null }]
  })
}

/** Tekst z panelu podzielony na akapity. */
export const paragraphs = (text: string | null | undefined): string[] =>
  (text ?? '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)

/** Czego brakuje szkicowi, żeby można było go opublikować i sprzedawać — lista dla pulpitu panelu. */
export function missingForSale(product: Pick<Product, 'price' | 'dimensions' | 'variants'>): string[] {
  const { width, depth, height } = product.dimensions ?? {}
  return [
    ...(product.price ? [] : ['cena']),
    ...(width && depth && height ? [] : ['wymiary']),
    ...((product.variants ?? []).some((variant) => (variant.images ?? []).length > 0) ? [] : ['zdjęcia']),
  ]
}
