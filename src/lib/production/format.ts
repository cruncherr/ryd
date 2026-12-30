/** Odmiana słowa przez liczbę: 1 sztuka, 2 sztuki, 5 sztuk. */
export function plural(count: number, one: string, few: string, many: string): string {
  if (count === 1) return one
  const last = count % 10
  const teens = count % 100
  return last >= 2 && last <= 4 && (teens < 12 || teens > 14) ? few : many
}

export const formatPieces = (count: number): string => `${count} ${plural(count, 'sztukę', 'sztuki', 'sztuk')}`
