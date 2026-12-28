// Ustala adres, który trafi do odnośników w e-mailach, na strony zamówień i do wyszukiwarek.
//
// Vercel podaje domenę podłączoną do projektu także wtedy, gdy jej ustawienia DNS prowadzą jeszcze
// gdzie indziej. Klient dostałby wtedy e-mail z odnośnikiem na niedziałającą stronę. Dlatego przed
// każdą budową sprawdzamy, czy pod domeną naprawdę odpowiada Vercel; jeśli nie — używamy adresu
// zapasowego. Po poprawieniu DNS wystarczy ponowne wdrożenie.
import { writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

export const FALLBACK_HOST = 'sklep-veluro.vercel.app'

/** Czy pod domeną odpowiada Vercel (a nie np. strona parkingowa poprzedniego hostingu). */
export async function domainServesStore(host, fetchImpl = fetch) {
  try {
    const response = await fetchImpl(`https://${host}/`, { redirect: 'manual', signal: AbortSignal.timeout(8000) })
    return response.headers.has('x-vercel-id') || response.headers.get('server') === 'Vercel'
  } catch {
    return false
  }
}

/** Adres do wpisania na czas budowy albo `null`, gdy niczego nie trzeba zmieniać. */
export async function resolveStoreUrl(env, fetchImpl = fetch) {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL
  if (env.NEXT_PUBLIC_SERVER_URL || !host || host === FALLBACK_HOST) return null
  return (await domainServesStore(host, fetchImpl)) ? null : `https://${FALLBACK_HOST}`
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const url = await resolveStoreUrl(process.env)
  if (url) {
    await writeFile('.env.production.local', `NEXT_PUBLIC_SERVER_URL=${url}\n`)
    console.log(`! Domena ${process.env.VERCEL_PROJECT_PRODUCTION_URL} nie prowadzi jeszcze do sklepu — odnośniki użyją ${url}.`)
  } else {
    console.log('✓ Adres sklepu działa.')
  }
}
