/** Kwoty liczymy na groszach (liczby całkowite), żeby uniknąć błędów zaokrągleń. */
export const toGrosze = (zloty: number): number => Math.round(zloty * 100)
export const fromGrosze = (grosze: number): number => Math.round(grosze) / 100

/** „3 990 zł” dla pełnych złotych, „3 990,50 zł” gdy są grosze. */
export function formatPLN(zloty: number): string {
  const grosze = toGrosze(zloty)
  const absolute = Math.abs(grosze)
  const rest = absolute % 100
  const grouped = String(Math.floor(absolute / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
  return `${grosze < 0 ? '−' : ''}${grouped}${rest === 0 ? '' : `,${String(rest).padStart(2, '0')}`}\u00a0zł`
}
