/** Polski numer rachunku: 26 cyfr z sumą kontrolną. Literówka w numerze to przelew do obcej osoby. */

export const cleanAccount = (value: unknown): string => (typeof value === 'string' ? value.replace(/[\s-]/g, '').replace(/^PL/i, '') : '')

export function isAccount(value: unknown): boolean {
  const digits = cleanAccount(value)
  if (!/^\d{26}$/.test(digits)) return false
  // „PL” to 2521; dwie cyfry kontrolne idą na koniec.
  return BigInt(`${digits.slice(2)}2521${digits.slice(0, 2)}`) % 97n === 1n
}

export const formatAccount = (value: string | null | undefined): string => {
  const digits = cleanAccount(value)
  return [digits.slice(0, 2), ...(digits.slice(2).match(/.{1,4}/g) ?? [])].join(' ').trim()
}
