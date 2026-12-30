/** Licznik odwiedzin: nazwa strony i źródło wejścia sprowadzone do krótkiej, zamkniętej listy. Bez danych osobowych. */

const SOURCES: Array<[RegExp, string]> = [
  [/(^|\.)google\./, 'Google'],
  [/(^|\.)bing\.com$|(^|\.)duckduckgo\.com$|(^|\.)yahoo\./, 'Inna wyszukiwarka'],
  [/(^|\.)(facebook|fb)\.com$|^fb\.me$/, 'Facebook'],
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)pinterest\./, 'Pinterest'],
  [/(^|\.)tiktok\.com$/, 'TikTok'],
  [/(^|\.)youtube\.com$/, 'YouTube'],
  [/(^|\.)allegro\.pl$/, 'Allegro'],
  [/(^|\.)olx\.pl$/, 'OLX'],
  [/(^|\.)ceneo\.pl$/, 'Ceneo'],
  [/(^|\.)homebook\.pl$/, 'Homebook'],
  [/(^|\.)(chatgpt|openai|perplexity|claude)\.(com|ai)$|(^|\.)gemini\.google\.com$/, 'Asystent AI'],
]

/** Oznaczenia z linków reklamowych, np. ?utm_source=facebook. */
const TAGS: Record<string, string> = {
  google: 'Google',
  bing: 'Inna wyszukiwarka',
  facebook: 'Facebook',
  fb: 'Facebook',
  instagram: 'Instagram',
  ig: 'Instagram',
  pinterest: 'Pinterest',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  allegro: 'Allegro',
  olx: 'OLX',
  ceneo: 'Ceneo',
  homebook: 'Homebook',
  newsletter: 'Newsletter',
  ulotka: 'Ulotka',
}

export const DIRECT = 'Bezpośrednio'
export const OTHER = 'Inna strona'

export function sourceName(referrer: string | null | undefined, tag: string | null | undefined, ownHost: string): string {
  const tagged = TAGS[(tag ?? '').trim().toLowerCase()]
  if (tagged) return tagged
  if (!referrer) return DIRECT
  let host: string
  try {
    host = new URL(referrer).hostname.toLowerCase()
  } catch {
    return DIRECT
  }
  if (host === ownHost) return DIRECT
  // Asystent AI przed wyszukiwarką: gemini.google.com też kończy się na google.com.
  const ordered = [...SOURCES].reverse()
  return ordered.find(([pattern]) => pattern.test(host))?.[1] ?? OTHER
}

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|axios|node-fetch/i
export const isBot = (userAgent: string | null | undefined): boolean => !userAgent || BOT.test(userAgent)

/** Strony, które liczymy z osobna. Reszta trafia do „inne”, więc tabela nie urośnie od przypadkowych adresów. */
export function countedPath(path: string, known: ReadonlySet<string>): string {
  const clean = path.split(/[?#]/)[0]?.replace(/\/+$/, '') || '/'
  return known.has(clean) ? clean : 'inne'
}
