import { syncNow } from '@/lib/campaigns/sync'
import { getPayloadClient } from '@/lib/payload'
import { clientFingerprint, rateLimit } from '@/lib/rateLimit'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }

/**
 * Doprowadza ceny do zgodności z harmonogramem kampanii. Adres jest otwarty, bo niczego nie przyjmuje
 * i niczego nie zdradza: wynik zależy wyłącznie od kampanii zapisanych w panelu. Woła go codzienny dozór.
 */
export async function POST(): Promise<Response> {
  if (!rateLimit(`harmonogram:${await clientFingerprint()}`, 6, 10 * 60_000)) return Response.json({ message: 'Za dużo zapytań.' }, { status: 429, headers })
  const payload = await getPayloadClient()
  try {
    return Response.json(await syncNow(payload), { headers })
  } catch (error) {
    payload.logger.error({ err: error }, 'Błąd harmonogramu kampanii')
    return Response.json({ message: 'Nie udało się.' }, { status: 500, headers })
  }
}
