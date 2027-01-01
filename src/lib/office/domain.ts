import { getSiteUrl } from '@/lib/site'

const isStarter = (host: string): boolean => host.endsWith('.vercel.app') || host.startsWith('localhost')

export type DomainState = { state: 'none' | 'waiting' | 'redeploy' | 'ready'; current: string; custom: string | null }

/**
 * Na jakim etapie jest domena. Adres sklepu ustala się przy budowie (deploy/adres-sklepu.mjs), więc gdy DNS
 * zacznie działać później, sklep trzeba jeszcze raz wdrożyć.
 */
export async function domainState(fetchImpl: typeof fetch = fetch): Promise<DomainState> {
  const current = new URL(getSiteUrl()).host
  if (!isStarter(current)) return { state: 'ready', current, custom: current }
  const custom = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? ''
  if (!custom || isStarter(custom)) return { state: 'none', current, custom: null }
  try {
    const response = await fetchImpl(`https://${custom}/`, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(4000) })
    const here = response.headers.has('x-vercel-id') || response.headers.get('server') === 'Vercel'
    return { state: here ? 'redeploy' : 'waiting', current, custom }
  } catch {
    return { state: 'waiting', current, custom }
  }
}
