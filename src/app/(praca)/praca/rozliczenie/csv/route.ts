import type { NextRequest } from 'next/server'

import { getPayloadClient } from '@/lib/payload'
import { isMonth, today } from '@/lib/production/days'
import { loadMonth, monthCsv } from '@/lib/production/reports'
import { getOwner } from '@/lib/production/session'

/** Rozliczenie miesiąca do Excela — tylko dla właściciela. */
export async function GET(request: NextRequest): Promise<Response> {
  if (!(await getOwner())) return new Response('Brak dostępu.', { status: 403 })
  const asked = request.nextUrl.searchParams.get('miesiac')
  const month = isMonth(asked) ? asked : today().slice(0, 7)
  return new Response(monthCsv(await loadMonth(await getPayloadClient(), month)), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="rozliczenie-${month}.csv"`, 'Cache-Control': 'no-store' },
  })
}
