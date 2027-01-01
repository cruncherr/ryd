import { cleanAccount } from '@/lib/office/account'

/**
 * Dane firmy z publicznego wykazu podatników VAT Ministerstwa Finansów (tzw. biała lista).
 * Wysyłamy tam wyłącznie NIP. Wynik tylko wypełnia formularz: szef sprawdza go i zapisuje sam.
 */
export type CompanyData = {
  legalName: string
  street: string
  postalCode: string
  city: string
  regon: string
  registry: string
  vat: '23' | 'zw' | ''
  accounts: string[]
}

const SMALL = new Set(['z', 'i', 'w', 'we', 'na', 'nad', 'pod', 'ul.', 'al.', 'os.', 'pl.'])

/** Wykaz podaje wszystko wielkimi literami. „UL. DŁUGA 5A” → „ul. Długa 5A”. */
export function readable(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLocaleLowerCase('pl')
      if (SMALL.has(lower) || /\d/.test(word)) return /\d/.test(word) ? word : lower
      return lower.replace(/(^|[-„"(])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toLocaleUpperCase('pl'))
    })
    .join(' ')
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

export function parseCompany(body: unknown): CompanyData | null {
  const subject = (body as { result?: { subject?: Record<string, unknown> | null } } | null)?.result?.subject
  if (!subject || !text(subject.name)) return null
  const name = text(subject.name)
  // Spółka ma adres siedziby, działalność jednoosobowa adres prowadzenia albo zamieszkania.
  const address = text(subject.workingAddress) || text(subject.residenceAddress)
  const parts = /^(.*?),?\s*(\d{2}-\d{3})\s+(.+)$/.exec(address)
  const krs = text(subject.krs)
  const status = text(subject.statusVat).toLowerCase()
  return {
    legalName: /SPÓŁKA|FUNDACJA|STOWARZYSZENIE|SP\.|S\.A\./i.test(name) ? name : readable(name),
    street: parts ? readable(parts[1] ?? '') : readable(address),
    postalCode: parts?.[2] ?? '',
    city: parts ? readable(parts[3] ?? '') : '',
    regon: text(subject.regon),
    registry: krs ? `KRS ${krs}` : 'CEIDG',
    vat: status === 'czynny' ? '23' : status === 'zwolniony' ? 'zw' : '',
    accounts: (Array.isArray(subject.accountNumbers) ? subject.accountNumbers : []).map(cleanAccount).filter(Boolean),
  }
}

export async function lookupCompany(nip: string, date: string, fetchImpl: typeof fetch = fetch): Promise<CompanyData | null> {
  const response = await fetchImpl(`https://wl-api.mf.gov.pl/api/search/nip/${nip}?date=${date}`, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw new Error(`Wykaz podatników VAT: ${response.status}`)
  return parseCompany(await response.json())
}
