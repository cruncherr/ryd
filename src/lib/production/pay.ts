import { fromGrosze, sum, toGrosze } from '@/lib/money'

import { SEGMENTS, type PartKind, type Segment } from './parts'

/** Rozliczenie pracy: stawka za sztukę × liczba sztuk, liczone w groszach. */

/** Droga dnia pracy: pracownik uzupełnia → wysyła → właściciel zatwierdza albo odsyła do poprawy. */
export const DAY_STATUSES = [
  { value: 'draft', label: 'W trakcie' },
  { value: 'submitted', label: 'Czeka na zatwierdzenie' },
  { value: 'returned', label: 'Do poprawy' },
  { value: 'approved', label: 'Zatwierdzony' },
] as const

export type DayStatus = (typeof DAY_STATUSES)[number]['value']

/** Wysłany i zatwierdzony dzień jest zamknięty dla pracownika. */
export const isOpenDay = (status: DayStatus | null | undefined): boolean => !status || status === 'draft' || status === 'returned'

export type Rates = Partial<Record<Segment, number | null>>
export type PriceList = Partial<Record<PartKind, Rates>>

const amount = (value: number | null | undefined): number | null => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null)

/** Stawka z karty mebla, a gdy jest pusta — z ogólnego cennika. `null` = właściciel jeszcze jej nie ustalił. */
export function rateFor(own: Rates | null | undefined, kind: PartKind, segment: Segment, priceList: PriceList): number | null {
  return amount(own?.[segment]) ?? amount(priceList[kind]?.[segment])
}

export const entryAmount = (rate: number | null | undefined, quantity: number): number | null => {
  const value = amount(rate)
  return value === null ? null : fromGrosze(toGrosze(value) * quantity)
}

export type PayEntry = { segment: Segment; quantity: number; rate?: number | null }
export type PayExtra = { amount?: number | null }

/** Suma dnia oraz liczba pozycji, które czekają na ustalenie stawki. */
export function dayTotal(entries: PayEntry[], extras: PayExtra[] = []): { total: number; missing: number } {
  const amounts = entries.map((entry) => entryAmount(entry.rate, entry.quantity))
  const extra = extras.map((item) => amount(item.amount))
  return {
    total: sum([...amounts, ...extra].map((value) => value ?? 0)),
    missing: [...amounts, ...extra].filter((value) => value === null).length,
  }
}

/** Suma według działów — do podsumowania miesiąca. */
export function bySegment(entries: PayEntry[]): Array<{ segment: Segment; label: string; quantity: number; total: number }> {
  return SEGMENTS.flatMap(({ value, label }) => {
    const mine = entries.filter((entry) => entry.segment === value)
    if (mine.length === 0) return []
    return [{ segment: value, label, quantity: mine.reduce((total, entry) => total + entry.quantity, 0), total: dayTotal(mine).total }]
  })
}

/** Czas pracy w minutach; zmiana nocna może skończyć się następnego dnia. */
export function workMinutes(start?: string | null, end?: string | null, breakMinutes?: number | null): number | null {
  const parse = (value?: string | null) => {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value ?? '')
    return match ? Number(match[1]) * 60 + Number(match[2]) : null
  }
  const from = parse(start)
  const to = parse(end)
  if (from === null || to === null || from === to) return null
  const total = (to > from ? to - from : to + 24 * 60 - from) - Math.max(0, breakMinutes ?? 0)
  return total > 0 ? total : null
}

export const hoursText = (minutes: number): string =>
  [minutes >= 60 && `${Math.floor(minutes / 60)} godz.`, (minutes % 60 > 0 || minutes < 60) && `${minutes % 60} min`].filter(Boolean).join(' ')
