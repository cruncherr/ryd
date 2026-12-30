import { createHash, randomBytes, timingSafeEqual } from 'crypto'
import type { Payload } from 'payload'

/** Tajne klucze do kalendarza (w adresie) i do codziennego raportu (w nagłówku). Nowy klucz unieważnia stary. */
export type KeyName = 'calendarKey' | 'reportKey'

export const newKey = (): string => randomBytes(24).toString('base64url')

const digest = (value: string) => createHash('sha256').update(value).digest()

export function sameKey(given: string | null | undefined, saved: string | null | undefined): boolean {
  if (!given || !saved) return false
  return timingSafeEqual(digest(given), digest(saved))
}

export async function hasKey(payload: Payload, name: KeyName, given: string | null | undefined): Promise<boolean> {
  if (!given || given.length > 100) return false
  const production = await payload.findGlobal({ slug: 'production', depth: 0 })
  return sameKey(given, production[name])
}
