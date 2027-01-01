// Ustala adres, który trafi do odnośników w e-mailach, na strony zamówień i do wyszukiwarek.
//
// Domena bywa podłączona do projektu, zanim jej ustawienia DNS zaczną prowadzić do sklepu. Klient dostałby
// wtedy e-mail z odnośnikiem na niedziałającą stronę. Dlatego przed każdą budową sprawdzamy, czy pod własną
// domeną naprawdę odpowiada Vercel; jeśli nie, używamy adresu zapasowego. Po poprawieniu DNS wystarczy
// ponowne wdrożenie. Domeny nie zgadujemy ze zmiennych Vercela: gdy projekt ma ich kilka, podaje najkrótszą.
import { writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

import { FALLBACK_HOST, servingHost, STORE_HOST } from './adresy.mjs'

/** Adres do wpisania na czas budowy albo `null`, gdy niczego nie trzeba zmieniać. */
export async function resolveStoreUrl(env, fetchImpl = fetch) {
  if (env.NEXT_PUBLIC_SERVER_URL || !env.VERCEL_PROJECT_PRODUCTION_URL) return null
  return `https://${(await servingHost(STORE_HOST, fetchImpl)) ?? FALLBACK_HOST}`
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const url = await resolveStoreUrl(process.env)
  if (url) await writeFile('.env.production.local', `NEXT_PUBLIC_SERVER_URL=${url}\n`)
  if (url === `https://${FALLBACK_HOST}`) console.log(`! Domena ${STORE_HOST} nie prowadzi jeszcze do sklepu — odnośniki użyją ${url}.`)
  else console.log(`✓ Adres sklepu: ${url ?? 'podany w ustawieniach'}`)
}
