import { createHash, timingSafeEqual } from 'crypto'
import type { Payload } from 'payload'

/**
 * Jednorazowy link do ustawienia konta właściciela: /praca/start/<token>. W kodzie jest tylko skrót losowego tokenu
 * (256 bitów), z którego nie da się odtworzyć linku. Link działa raz i do podanego dnia. Nowy, np. po utracie hasła
 * i telefonu, robi się przez podmianę skrótu tutaj albo w zmiennej OWNER_LINK_SHA256 na hostingu.
 */
const LINK = { sha256: '0a01c74c7d73738ac66391b6ad41774fac888e719de2ad51f0b633956ad509f4', until: '2027-01-15T22:59:59.000Z' }

const digest = (token: string) => createHash('sha256').update(token).digest()

const current = () => (process.env.OWNER_LINK_SHA256 ? { sha256: process.env.OWNER_LINK_SHA256.trim().toLowerCase(), until: null } : LINK)

export const setupMarker = (): string => `start:${current().sha256.slice(0, 12)}`

/** Czy link jest prawdziwy, w terminie i jeszcze nieużyty. */
export async function isSetupOpen(payload: Payload, token: string, now: Date = new Date()): Promise<boolean> {
  const { sha256, until } = current()
  if (!/^[a-f0-9]{64}$/.test(sha256) || (until && now > new Date(until))) return false
  if (!timingSafeEqual(digest(token), Buffer.from(sha256, 'hex'))) return false
  const used = await payload.count({ collection: 'counters', where: { key: { equals: setupMarker() } } })
  return used.totalDocs === 0
}
