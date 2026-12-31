import { createHmac, randomBytes, timingSafeEqual } from 'crypto'

/** Kody jednorazowe z aplikacji uwierzytelniającej (RFC 6238: SHA-1, 6 cyfr, co 30 sekund). */
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const STEP = 30

export function toBase32(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let text = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      text += ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
    value &= (1 << bits) - 1
  }
  return bits > 0 ? text + ALPHABET[(value << (5 - bits)) & 31] : text
}

export function fromBase32(text: string): Buffer {
  const bytes: number[] = []
  let bits = 0
  let value = 0
  for (const char of text.toUpperCase().replace(/[^A-Z2-7]/g, '')) {
    value = (value << 5) | ALPHABET.indexOf(char)
    bits += 5
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
    value &= (1 << bits) - 1
  }
  return Buffer.from(bytes)
}

export const newSecret = (): string => toBase32(randomBytes(20))

export function codeAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(step))
  const digest = createHmac('sha1', fromBase32(secret)).update(counter).digest()
  const offset = digest[digest.length - 1]! & 15
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

export const stepOf = (now: Date = new Date()): number => Math.floor(now.getTime() / 1000 / STEP)

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/**
 * Numer przedziału czasu, w którym kod jest ważny, albo `null`. Przyjmujemy też kod sprzed i po 30 sekundach
 * (różnice zegarów), ale nigdy kodu już użytego — dlatego liczy się tylko przedział późniejszy niż `lastStep`.
 */
export function matchCode(secret: string, code: string, lastStep = 0, now: Date = new Date()): number | null {
  const clean = code.replace(/\s/g, '')
  if (!/^\d{6}$/.test(clean)) return null
  const current = stepOf(now)
  for (const step of [current, current - 1, current + 1]) {
    if (step > lastStep && same(codeAt(secret, step), clean)) return step
  }
  return null
}

export const otpAuthUrl = (secret: string, account: string, issuer: string): string =>
  `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}`

/** Kody zapasowe na wypadek zgubienia telefonu, np. „k7f2-9qmd”. W bazie trzymamy tylko ich skróty. */
export const newRecoveryCodes = (count = 8): string[] =>
  Array.from({ length: count }, () => {
    const text = toBase32(randomBytes(5)).toLowerCase().slice(0, 8)
    return `${text.slice(0, 4)}-${text.slice(4)}`
  })
