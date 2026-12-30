import type { NextRequest } from 'next/server'

import { formatAccount } from '@/lib/office/account'
import { csv, csvResponse } from '@/lib/office/csv'
import { closingMonth } from '@/lib/office/month'
import { loadPayouts } from '@/lib/office/payouts'
import { getPayloadClient } from '@/lib/payload'
import { isMonth, monthLabel } from '@/lib/production/days'
import { getOwner } from '@/lib/production/session'

/** Lista przelewów do zrobienia — tylko dla właściciela. */
export async function GET(request: NextRequest): Promise<Response> {
  if (!(await getOwner())) return new Response('Brak dostępu.', { status: 403 })
  const asked = request.nextUrl.searchParams.get('miesiac')
  const month = isMonth(asked) ? asked : closingMonth()
  const rows = (await loadPayouts(await getPayloadClient(), month)).filter((row) => !row.paidAt && row.total > 0)
  const title = `Wynagrodzenie za ${monthLabel(month)}`
  return csvResponse(csv(['Odbiorca', 'Numer konta', 'Kwota (zł)', 'Tytuł'], rows.map((row) => [row.name, formatAccount(row.account), row.total, title])), `przelewy-${month}.csv`)
}
