/**
 * Opinie klientów — obliczenia bez dostępu do bazy: średnia, rozkład ocen, podpis autora.
 * Te same funkcje służą stronie produktu, kartom na liście i danym dla wyszukiwarek.
 */

export type RatingSummary = {
  count: number
  /** Średnia z jednym miejscem po przecinku (np. 4.6); 0, gdy brak opinii. */
  average: number
  /** Liczba opinii z daną oceną: indeks 0 = 1 gwiazdka, indeks 4 = 5 gwiazdek. */
  distribution: [number, number, number, number, number]
}

export const EMPTY_SUMMARY: RatingSummary = { count: 0, average: 0, distribution: [0, 0, 0, 0, 0] }

export function summarize(ratings: number[]): RatingSummary {
  const valid = ratings.filter((rating) => Number.isInteger(rating) && rating >= 1 && rating <= 5)
  if (valid.length === 0) return EMPTY_SUMMARY
  const distribution: RatingSummary['distribution'] = [0, 0, 0, 0, 0]
  for (const rating of valid) distribution[rating - 1] = (distribution[rating - 1] ?? 0) + 1
  const average = Math.round((valid.reduce((total, rating) => total + rating, 0) / valid.length) * 10) / 10
  return { count: valid.length, average, distribution }
}

/** Łączy podsumowania wielu produktów w jedno (średnia całego sklepu, liczona z pojedynczych ocen). */
export function mergeSummaries(summaries: RatingSummary[]): RatingSummary {
  return summarize(
    summaries.flatMap((summary) => summary.distribution.flatMap((count, index) => Array.from({ length: count }, () => index + 1))),
  )
}

/** „4,6” — średnia po polsku, z przecinkiem. */
export function formatAverage(average: number): string {
  return average.toFixed(1).replace('.', ',')
}

/** „12 opinii”, „1 opinia”, „3 opinie”. */
export function reviewsLabel(count: number): string {
  const lastTwo = count % 100
  const last = count % 10
  if (count === 1) return '1 opinia'
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} opinie`
  return `${count} opinii`
}

/** Domyślny podpis pod opinią: imię i pierwsza litera nazwiska — bez pełnych danych klienta. */
export function defaultAuthorName(firstName: string | null | undefined, lastName: string | null | undefined): string {
  const first = (firstName ?? '').trim()
  const initial = (lastName ?? '').trim().charAt(0)
  return [first, initial ? `${initial.toLocaleUpperCase('pl')}.` : ''].filter(Boolean).join(' ') || 'Klient sklepu'
}

/** Opinię można wystawić, gdy mebel jest już w drodze albo dostarczony. */
export function canReview(order: { status: string; isTest?: boolean | null }): boolean {
  return order.status === 'shipped' || order.status === 'completed'
}
