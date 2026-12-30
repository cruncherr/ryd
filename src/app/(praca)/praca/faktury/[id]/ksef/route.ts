import { documentOf } from '@/lib/office/invoices'
import { ksefXml } from '@/lib/office/ksef'
import { getPayloadClient } from '@/lib/payload'
import { getOwner } from '@/lib/production/session'

/** Plik faktury do wczytania w KSeF — tylko dla właściciela. */
export async function GET(_request: Request, { params }: RouteContext<'/praca/faktury/[id]/ksef'>): Promise<Response> {
  if (!(await getOwner())) return new Response('Brak dostępu.', { status: 403 })
  const id = Number((await params).id)
  const payload = await getPayloadClient()
  const invoice = Number.isInteger(id) ? await payload.findByID({ collection: 'invoices', id, depth: 0, disableErrors: true }) : null
  const data = invoice && documentOf(invoice)
  if (!data) return new Response('Nie ma takiej faktury.', { status: 404 })
  return new Response(ksefXml(data), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Content-Disposition': `attachment; filename="${data.number.replace(/[^A-Za-z0-9-]+/g, '-')}.xml"`, 'Cache-Control': 'no-store' },
  })
}
