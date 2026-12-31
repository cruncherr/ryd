/** Możliwości, które daje strona otwarta w Claude: baza, pliki, odczyt obrazów i pobieranie. Poza Claude zwraca `null`. */
type Host = { claude?: { use: (name: string) => Promise<unknown> } }

export const inClaude = (): boolean => Boolean((globalThis as Host).claude)
export const capability = async <T>(name: string): Promise<T | null> => ((await (globalThis as Host).claude?.use(name)) ?? null) as T | null
