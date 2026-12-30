import { createHash, randomInt } from 'crypto'

/** Tematy zgłoszeń anonimowych i kod, który pozwala wrócić po odpowiedź. */
export const REPORT_TOPICS = [
  { value: 'safety', label: 'Bezpieczeństwo pracy' },
  { value: 'pay', label: 'Wypłata lub rozliczenie' },
  { value: 'people', label: 'Zachowanie lub atmosfera' },
  { value: 'quality', label: 'Jakość mebli lub materiałów' },
  { value: 'idea', label: 'Pomysł' },
  { value: 'other', label: 'Coś innego' },
] as const
export type ReportTopic = (typeof REPORT_TOPICS)[number]['value']

export const REPORT_STATUSES = [
  { value: 'new', label: 'Nowe' },
  { value: 'open', label: 'W toku' },
  { value: 'closed', label: 'Zakończone' },
] as const

export const REPORT_MIN = 10
export const REPORT_MAX = 4000

// Bez znaków, które łatwo pomylić przy przepisywaniu (0 i O, 1 i I).
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const LENGTH = 16

export const newCode = (): string => Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
export const showCode = (code: string): string => (code.match(/.{1,4}/g) ?? []).join('-')

export function cleanCode(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const code = value.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return code.length === LENGTH && [...code].every((char) => ALPHABET.includes(char)) ? code : null
}

export const hashCode = (code: string): string => createHash('sha256').update(`zgloszenie:${code}`).digest('hex')
