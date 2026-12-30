import { getPayloadClient } from '@/lib/payload'
import { ordersIcs } from '@/lib/production/calendar'
import { hasKey } from '@/lib/production/keys'
import { loadCalendar } from '@/lib/production/orders'
import { clientFingerprint, rateLimit } from '@/lib/rateLimit'
import { getSiteUrl } from '@/lib/site'

/** Subskrypcja kalendarza (Google, Apple, Outlook). Tajny klucz jest w adresie: /praca/kalendarz/<klucz>.ics */
export async function GET(_request: Request, { params }: RouteContext<'/praca/kalendarz/[klucz]'>): Promise<Response> {
  const { klucz } = await params
  if (!rateLimit(`kalendarz:${await clientFingerprint()}`, 60, 10 * 60_000)) return new Response('Za dużo zapytań.', { status: 429 })
  const payload = await getPayloadClient()
  if (!(await hasKey(payload, 'calendarKey', klucz.replace(/\.ics$/, '')))) return new Response('Nie ma takiego kalendarza.', { status: 404 })
  return new Response(ordersIcs(await loadCalendar(payload), getSiteUrl()), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="zamowienia.ics"',
      'Cache-Control': 'private, max-age=300',
      'X-Robots-Tag': 'noindex',
    },
  })
}
