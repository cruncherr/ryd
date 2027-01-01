import { gunzipSync, gzipSync } from 'zlib'

import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache'

/** Wspólny znacznik zapamiętanych list — po każdej zmianie w panelu tracą ważność razem ze stronami. */
const TAG = 'katalog'

export const pack = (value: unknown): string => gzipSync(JSON.stringify(value)).toString('base64')
export const unpack = <T>(packed: string): T => JSON.parse(gunzipSync(Buffer.from(packed, 'base64')).toString('utf8')) as T

/**
 * Zapamiętuje na 5 minut duże zapytanie, którego potrzebuje prawie każda strona (np. lista wszystkich produktów).
 * Bez tego każda strona i każde wejście czytały z bazy cały katalog i przy większym ruchu brakowało jej pamięci.
 * Lista jest spakowana, bo Next.js nie przechowuje wpisów większych niż 2 MB. Wynik jest wspólny dla wszystkich
 * klientów, więc zapytanie musi korzystać z publicznych uprawnień (overrideAccess: false).
 */
export function sharedQuery<Args extends unknown[], T>(name: string, load: (...args: Args) => Promise<T>): (...args: Args) => Promise<T> {
  // Podczas pracy nad sklepem (pnpm dev) zmiany mają być widoczne od razu.
  if (process.env.NODE_ENV !== 'production') return load
  // BUILD_STAMP: nowa wersja sklepu nie korzysta z list zapamiętanych przez poprzednią (patrz next.config.ts).
  const cached = unstable_cache(async (...args: Args) => pack(await load(...args)), ['lista', name, process.env.BUILD_STAMP ?? ''], { tags: [TAG], revalidate: 300 })
  return async (...args) => unpack<T>(await cached(...args))
}

/** Odświeża od razu wszystkie strony sklepu i zapamiętane listy. */
export function refreshSite(): void {
  revalidateTag(TAG, { expire: 0 })
  revalidatePath('/', 'layout')
}
