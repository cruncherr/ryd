import { getSiteUrl } from '@/lib/site'

import { FALLBACK_HOST, servingHost, STORE_HOST } from '../../../deploy/adresy.mjs'

export type DomainState = { state: 'waiting' | 'redeploy' | 'ready'; current: string; custom: string }

/**
 * Na jakim etapie jest własna domena. Adres sklepu ustala się przy budowie (deploy/adres-sklepu.mjs), więc gdy DNS
 * zacznie działać później, sklep trzeba jeszcze raz wdrożyć.
 */
export async function domainState(fetchImpl: typeof fetch = fetch): Promise<DomainState> {
  const current = new URL(getSiteUrl()).host
  const isStarter = current === FALLBACK_HOST || current.startsWith('localhost')
  if (!isStarter) return { state: 'ready', current, custom: current }
  const serving = await servingHost(STORE_HOST, (url, init) => fetchImpl(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(4000) }))
  return { state: serving ? 'redeploy' : 'waiting', current, custom: serving ?? STORE_HOST }
}
