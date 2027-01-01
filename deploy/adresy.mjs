// Adresy sklepu w jednym miejscu: korzystają z nich skrypt budowy, next.config.ts i strona „Uruchomienie”.

/** Własna domena sklepu. Zmieniasz domenę? Dodaj nową w Vercel i wpisz ją tutaj. */
export const STORE_HOST = 'www.veluro.studio'

/** Rekordy, które Vercel podał dla tej domeny (projekt sklepu, Settings → Domains). Wpisuje się je u rejestratora. */
export const STORE_DNS = { registrar: 'home.pl', a: '216.198.79.1', cname: 'e0505a11ccb39f01.vercel-dns-017.com' }

/** Adres startowy na Vercelu. Działa zawsze, także gdy własna domena jeszcze tu nie prowadzi. */
export const FALLBACK_HOST = 'sklep-veluro.vercel.app'

/**
 * Host, pod którym sklep naprawdę odpowiada, albo `null` (np. strona parkingowa poprzedniego hostingu).
 * Gdy Vercel przenosi z „www” na adres bez „www” lub odwrotnie, zwraca ten docelowy.
 *
 * @param {string} host
 * @param {(url: string, init: RequestInit) => Promise<Response>} [fetchImpl]
 * @returns {Promise<string | null>}
 */
export async function servingHost(host, fetchImpl = fetch) {
  try {
    const response = await fetchImpl(`https://${host}/`, { redirect: 'manual', signal: AbortSignal.timeout(8000) })
    if (!response.headers.has('x-vercel-id') && response.headers.get('server') !== 'Vercel') return null
    const location = response.headers.get('location')
    return location ? new URL(location, `https://${host}`).host : host
  } catch {
    return null
  }
}
