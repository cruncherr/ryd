import type { NextRequest } from 'next/server'

import { csv, csvResponse } from '@/lib/office/csv'
import { dayOf, lastDayOf } from '@/lib/office/dates'
import { closingMonth } from '@/lib/office/month'
import { getPayloadClient } from '@/lib/payload'
import { isMonth } from '@/lib/production/days'
import { getOwner } from '@/lib/production/session'

/** Rejestr faktur z miesiąca dla księgowości — tylko dla właściciela. */
export async function GET(request: NextRequest): Promise<Response> {
  if (!(await getOwner())) return new Response('Brak dostępu.', { status: 403 })
  const asked = request.nextUrl.searchParams.get('miesiac')
  const month = isMonth(asked) ? asked : closingMonth()
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'invoices',
    where: { and: [{ issueDate: { greater_than_equal: `${month}-01T00:00:00.000Z` } }, { issueDate: { less_than_equal: `${lastDayOf(month)}T23:59:59.999Z` } }] },
    depth: 0,
    pagination: false,
    sort: 'issueDate',
  })
  const rows = found.docs.map((invoice) => [
    invoice.kind === 'sale' ? 'Sprzedaż' : 'Zakup',
    invoice.number,
    invoice.partner,
    invoice.partnerNip ?? '',
    dayOf(invoice.issueDate) ?? '',
    dayOf(invoice.dueDate) ?? '',
    dayOf(invoice.paidAt) ?? '',
    invoice.net ?? '',
    invoice.vat ?? '',
    invoice.gross,
    invoice.ksefNumber ?? '',
  ])
  return csvResponse(csv(['Rodzaj', 'Numer', 'Dostawca lub klient', 'NIP', 'Data wystawienia', 'Termin', 'Zapłacono', 'Netto (zł)', 'VAT (zł)', 'Brutto (zł)', 'Numer KSeF'], rows), `faktury-${month}.csv`)
}
