import type { DrawingSize } from '@/lib/productInfo'

/**
 * Produkcja mebli: działy, elementy mebla i ich wymiary. Czysta logika — bez bazy i bez Reacta,
 * żeby te same zasady działały w panelu pracownika, w panelu właściciela i w testach.
 */

/** Działy w kolejności, w jakiej mebel przez nie przechodzi. */
export const SEGMENTS = [
  { value: 'stolarnia', label: 'Stolarnia', task: 'stelaż' },
  { value: 'wyklejarnia', label: 'Wyklejarnia', task: 'pianki' },
  { value: 'szycie', label: 'Szycie', task: 'pokrowiec' },
  { value: 'tapicernia', label: 'Tapicernia', task: 'obicie' },
] as const

export type Segment = (typeof SEGMENTS)[number]['value']

export const SEGMENT_VALUES = SEGMENTS.map((segment) => segment.value)
export const isSegment = (value: unknown): value is Segment => SEGMENT_VALUES.includes(value as Segment)

/** Miejsce elementu w meblu: decyduje o numerze na rysunku, wymiarach i stawce z cennika. */
export const PART_KINDS = [
  { value: 'seat', label: 'Siedzisko' },
  { value: 'chaise', label: 'Szezlong' },
  { value: 'arm', label: 'Bok' },
  { value: 'back', label: 'Oparcie' },
  { value: 'headrest', label: 'Zagłówek' },
  { value: 'sleeper', label: 'Część wysuwana do spania' },
  { value: 'headboard', label: 'Zagłówek łóżka' },
  { value: 'rail', label: 'Bok łóżka' },
  { value: 'footboard', label: 'Przód łóżka' },
  { value: 'body', label: 'Korpus' },
  { value: 'top', label: 'Blat' },
  { value: 'base', label: 'Podstawa' },
  { value: 'panel', label: 'Panel' },
  { value: 'cushion', label: 'Poduszka' },
  { value: 'mattress', label: 'Materac' },
  { value: 'assembly', label: 'Montaż i kontrola końcowa' },
  { value: 'other', label: 'Inny element' },
] as const

export type PartKind = (typeof PART_KINDS)[number]['value']

export type PartTemplate = { name: string; kind: PartKind; quantity: number; segments: Segment[] }

const ALL: Segment[] = ['stolarnia', 'wyklejarnia', 'szycie', 'tapicernia']
const SOFT: Segment[] = ['wyklejarnia', 'szycie', 'tapicernia']
const FINISH: PartTemplate = { name: 'Montaż i kontrola końcowa', kind: 'assembly', quantity: 1, segments: ['tapicernia'] }

type TemplateInput = { category: string; corner: boolean; sleeper: boolean; storage?: boolean; title?: string }

/** Lista elementów na start — właściciel poprawia ją na karcie warsztatowej konkretnego mebla. */
export function defaultParts({ category, corner, sleeper, storage = false }: TemplateInput): PartTemplate[] {
  switch (category) {
    case 'narozniki':
    case 'sofy':
      return [
        { name: 'Siedzisko', kind: 'seat', quantity: 1, segments: ALL },
        ...(corner ? [{ name: 'Szezlong', kind: 'chaise' as const, quantity: 1, segments: ALL }] : []),
        ...(sleeper ? [{ name: 'Część wysuwana do spania', kind: 'sleeper' as const, quantity: 1, segments: ALL }] : []),
        { name: 'Oparcie', kind: 'back', quantity: 1, segments: ALL },
        ...(corner ? [{ name: 'Zagłówek', kind: 'headrest' as const, quantity: 1, segments: SOFT }] : []),
        { name: 'Bok', kind: 'arm', quantity: corner ? 1 : 2, segments: ALL },
        FINISH,
      ]
    case 'lozka':
      return [
        { name: 'Zagłówek łóżka', kind: 'headboard', quantity: 1, segments: ALL },
        { name: 'Bok łóżka', kind: 'rail', quantity: 2, segments: ALL },
        { name: 'Przód łóżka', kind: 'footboard', quantity: 1, segments: ALL },
        FINISH,
      ]
    case 'fotele':
      return [
        { name: 'Siedzisko', kind: 'seat', quantity: 1, segments: ALL },
        { name: 'Oparcie', kind: 'back', quantity: 1, segments: ALL },
        { name: 'Bok', kind: 'arm', quantity: 2, segments: ALL },
        FINISH,
      ]
    case 'krzesla':
      return [
        { name: 'Siedzisko', kind: 'seat', quantity: 1, segments: ALL },
        { name: 'Oparcie', kind: 'back', quantity: 1, segments: ALL },
        FINISH,
      ]
    case 'pufy':
      return [
        { name: 'Korpus', kind: 'body', quantity: 1, segments: ALL },
        ...(storage ? [{ name: 'Wieko', kind: 'seat' as const, quantity: 1, segments: ALL }] : []),
        FINISH,
      ]
    case 'lawki':
      return [{ name: 'Siedzisko', kind: 'seat', quantity: 1, segments: ALL }, { name: 'Podstawa', kind: 'base', quantity: 1, segments: ['stolarnia'] }, FINISH]
    case 'stoliki-i-stoly':
      return [
        { name: 'Blat', kind: 'top', quantity: 1, segments: ['stolarnia'] },
        { name: 'Podstawa', kind: 'base', quantity: 1, segments: ['stolarnia'] },
      ]
    case 'panele-scienne':
      return [{ name: 'Panel', kind: 'panel', quantity: 1, segments: ALL }]
    case 'poduszki':
      return [{ name: 'Poduszka', kind: 'cushion', quantity: 1, segments: ['szycie'] }]
    case 'materace':
      return [{ name: 'Materac', kind: 'mattress', quantity: 1, segments: ['wyklejarnia', 'szycie'] }]
    default:
      return [{ name: 'Korpus', kind: 'body', quantity: 1, segments: ALL }, FINISH]
  }
}

export type PartSize = { width: number | null; depth: number | null; height: number | null; /** Wyliczone z gabarytów mebla, nie podane przez warsztat. */ estimated: boolean }

const positive = (value: number | null | undefined): number | null => (typeof value === 'number' && value > 0 ? Math.round(value * 10) / 10 : null)

/**
 * Wymiary elementu wyliczone z wymiarów mebla — tylko tam, gdzie wynikają z nich wprost
 * (np. siedzisko = cała szerokość − bok − szezlong). Czego nie da się wyliczyć, zostaje puste.
 */
export function derivedSize(kind: PartKind, size: DrawingSize | null, corner: boolean): PartSize {
  const none: PartSize = { width: null, depth: null, height: null, estimated: true }
  if (!size) return none
  const { width, depth, height, bodyDepth, chaiseWidth, seatHeight, armWidth, armHeight } = size
  const legs = size.legHeight ?? 0
  const box = seatHeight ? seatHeight - legs : null
  const arms = armWidth ? armWidth * (corner ? 1 : 2) : null
  switch (kind) {
    case 'seat':
      if (corner ? !chaiseWidth || !arms : !arms) return none
      return { ...none, width: positive(width - (arms ?? 0) - (corner ? (chaiseWidth ?? 0) : 0)), depth: positive(corner ? bodyDepth : depth), height: positive(box) }
    case 'chaise':
      return { ...none, width: positive(chaiseWidth), depth: positive(depth), height: positive(box) }
    case 'arm':
      return { ...none, width: positive(armWidth), depth: positive(corner ? bodyDepth : depth), height: positive(armHeight ? armHeight - legs : null) }
    case 'back':
      return { ...none, width: arms ? positive(width - arms) : null, height: positive(height && seatHeight ? height - seatHeight : null) }
    case 'headboard':
      return { ...none, width: positive(width), height: positive(height) }
    case 'rail':
      return none
    case 'body':
    case 'panel':
    case 'cushion':
    case 'mattress':
      return { ...none, width: positive(width), depth: positive(depth), height: positive(height ? height - legs : null) }
    case 'top':
      return { ...none, width: positive(width), depth: positive(depth) }
    default:
      return none
  }
}

type SizeInput = { width?: number | null; depth?: number | null; height?: number | null }

/** Wymiary z karty warsztatowej mają pierwszeństwo; dopiero gdy nie ma żadnego, sklep wylicza orientacyjne. */
export function partSize(own: SizeInput, kind: PartKind, size: DrawingSize | null, corner: boolean): PartSize {
  const width = positive(own.width)
  const depth = positive(own.depth)
  const height = positive(own.height)
  if (width || depth || height) return { width, depth, height, estimated: false }
  return derivedSize(kind, size, corner)
}

const number = (value: number) => String(value).replace('.', ',')

/** „ok. 150 × 100 × 33 cm”; brak któregoś wymiaru to „?”, żeby nikt nie uznał, że go nie ma. */
export function sizeText(size: PartSize): string | null {
  const values = [size.width, size.depth, size.height]
  if (values.every((value) => value === null)) return null
  return `${size.estimated ? 'ok. ' : ''}${values.map((value) => (value === null ? '?' : number(value))).join(' × ')} cm`
}
