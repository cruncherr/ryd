import { getOwner } from '@/lib/production/session'
import { buildReport } from '@/lib/projects/cutlist'
import { cutlistCsv, machineZip } from '@/lib/projects/mpr'
import { loadProject } from '@/lib/projects/store'

/** Pliki do pobrania: lista formatek (CSV) i paczka dla maszyn (ZIP). Bez danych klienta — trafiają na halę. */
export async function GET(_request: Request, { params }: RouteContext<'/praca/projekty/[id]/pliki/[rodzaj]'>): Promise<Response> {
  if (!(await getOwner())) return new Response('Brak dostępu.', { status: 403 })
  const { id, rodzaj } = await params
  const project = await loadProject(Number(id))
  if (!project || (rodzaj !== 'formatki' && rodzaj !== 'homag')) return new Response('Nie ma takiego pliku.', { status: 404 })
  const report = buildReport(project.design, project.catalog)
  const send = (body: BodyInit, type: string, name: string) => new Response(body, { headers: { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' } })
  if (rodzaj === 'formatki') return send(cutlistCsv(report, project.catalog), 'text/csv; charset=utf-8', `projekt-${project.doc.id}-formatki.csv`)
  return send(Buffer.from(machineZip(report, project.catalog, `Projekt ${project.doc.id}`)), 'application/zip', `projekt-${project.doc.id}-homag.zip`)
}
