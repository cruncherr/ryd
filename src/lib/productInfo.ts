import { asCategory } from '@/lib/catalog'
import { sizeName } from '@/lib/configurator'
import { isMattress } from '@/lib/matching'
import type { Product } from '@/payload-types'

/** Dane o meblu pokazywane w „Szczegółach” i na karcie produktu. Czego nie ma w panelu, tego nie pokazujemy. */

export type InfoRow = { label: string; value: string }

const number = (value: number) => String(value).replace('.', ',')
const cm = (value: number) => `${number(value)} cm`

type Shape = Pick<Product, 'dimensions' | 'sideChoice'> & Partial<Pick<Product, 'sizes'>>

/** Łóżko: rama jest tylko trochę większa od materaca i nie ma szezlonga — po tym je poznajemy, bez osobnego pola w panelu. */
export function isBed(product: Shape): boolean {
  const size = product.dimensions
  if (!size?.width || !size.depth || !size.sleepWidth || !size.sleepLength || isMattress(product)) return false
  if (size.bodyDepth || size.chaiseWidth || product.sideChoice) return false
  const fits = (outer: number, mattress: number) => outer >= mattress && outer - mattress <= 60
  return fits(size.width, size.sleepWidth) && fits(size.depth, size.sleepLength)
}

/** Najważniejsze wymiary przy cenie: gabaryty i miejsce do spania. */
export function keyDimensions(product: Shape): InfoRow[] {
  const size = product.dimensions
  // Rozmiar materaca klient wybiera niżej — przy cenie zostaje to, co wspólne dla wszystkich.
  if (product.sizes?.length) return size?.height ? [{ label: 'Wysokość', value: cm(size.height) }] : []
  if (!size?.width || !size.depth) return []
  const join = (...values: number[]) => `${values.map(number).join(' × ')} cm`
  const lying = isBed(product) || isMattress(product)
  const rows = [{ label: lying ? 'Szer. × dł. × wys.' : 'Szer. × gł. × wys.', value: join(size.width, size.depth, ...(size.height ? [size.height] : [])) }]
  if (!size.height) rows[0]!.label = lying ? 'Szer. × dł.' : 'Szer. × gł.'
  if (size.sleepWidth && size.sleepLength && !isMattress(product)) {
    rows.push({ label: isBed(product) ? 'Materac' : 'Miejsce do spania', value: join(size.sleepWidth, size.sleepLength) })
  }
  return rows
}

export type FurnitureKind = 'bed' | 'mattress' | 'other'

export const furnitureKind = (product: Shape): FurnitureKind =>
  isMattress(product) ? 'mattress' : isBed(product) ? 'bed' : 'other'

/** Wszystkie wymiary: najpierw całego mebla, potem jego elementów (te mogą być orientacyjne — „ok.”). */
export function dimensionRows(dimensions: Product['dimensions'], kind: FurnitureKind = 'other', sizes?: Product['sizes']): InfoRow[] {
  if (!dimensions) return []
  if (sizes?.length) {
    return [
      ...(dimensions.height ? [{ label: 'Wysokość', value: cm(dimensions.height) }] : []),
      { label: 'Rozmiary', value: sizes.filter((size) => size.available !== false).map(sizeName).join(', ') || 'chwilowo niedostępne' },
    ]
  }
  const bed = kind === 'bed'
  const rows: InfoRow[] = []
  const add = (label: string, value: number | null | undefined, prefix = '') => {
    if (typeof value === 'number' && value > 0) rows.push({ label, value: `${prefix}${cm(value)}` })
  }
  add('Szerokość', dimensions.width)
  add(kind === 'other' ? 'Głębokość' : 'Długość', dimensions.depth)
  add(bed ? 'Wysokość zagłówka' : 'Wysokość', dimensions.height)
  if (dimensions.sleepWidth && dimensions.sleepLength && kind !== 'mattress') {
    rows.push({
      label: bed ? 'Rozmiar materaca' : 'Powierzchnia spania',
      value: `${number(dimensions.sleepWidth)} × ${cm(dimensions.sleepLength)}`,
    })
  }
  const about = dimensions.approximate ? 'ok. ' : ''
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
}

/** Szkic rysujemy dla sof, narożników i łóżek — krzesło czy stolik wyglądałyby na nim jak sofa. */
export function drawingSize(product: Shape & Pick<Product, 'category'>): DrawingSize | null {
  const { dimensions } = product
  if (!dimensions?.width || !dimensions.depth || isMattress(product)) return null
  const slug = asCategory(product.category)?.slug ?? ''
  const drawable = Boolean(dimensions.sleepWidth || dimensions.bodyDepth || product.sideChoice) || ['sofy', 'narozniki', 'lozka'].includes(slug)
  if (!drawable) return null
  const { width, depth, height, bodyDepth, chaiseWidth, seatHeight, armWidth, armHeight, legHeight, approximate } = dimensions
  return { width, depth, height, bodyDepth, chaiseWidth, seatHeight, armWidth, armHeight, legHeight, approximate }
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
