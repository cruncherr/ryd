import { getPayloadClient } from '@/lib/payload'
import { hasKey } from '@/lib/production/keys'
import { clientFingerprint, rateLimit } from '@/lib/rateLimit'
import { buildReport } from '@/lib/report'

export const dynamic = 'force-dynamic'

const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }

/** Dane do codziennego raportu, tylko do odczytu i tylko z kluczem ze strony /praca/kalendarz. */
export async function GET(request: Request): Promise<Response> {
  if (!rateLimit(`raport:${await clientFingerprint()}`, 30, 10 * 60_000)) return Response.json({ message: 'Za dużo zapytań.' }, { status: 429, headers })
  const payload = await getPayloadClient()
  const key = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!(await hasKey(payload, 'reportKey', key))) return Response.json({ message: 'Brak dostępu.' }, { status: 401, headers })
  return Response.json(await buildReport(payload), { headers })
}
