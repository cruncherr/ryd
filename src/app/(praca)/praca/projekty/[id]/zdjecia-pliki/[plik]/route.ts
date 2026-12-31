import { getPayloadClient } from '@/lib/payload'
import { photoResponse } from '@/lib/projects/photos'

/** Zdjęcie projektu — tylko dla właściciela, nigdy w pamięci pośredniej. */
export async function GET(_request: Request, { params }: RouteContext<'/praca/projekty/[id]/zdjecia-pliki/[plik]'>): Promise<Response> {
  const { id, plik } = await params
  const payload = await getPayloadClient()
  const fileId = Number(plik)
  const file = Number.isInteger(fileId) ? await payload.findByID({ collection: 'project-files', id: fileId, depth: 0, disableErrors: true }) : null
  if (!file || String(file.project) !== id) return new Response('Nie ma takiego pliku.', { status: 404 })
  const response = await photoResponse(payload, file)
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'private, no-store')
  headers.set('X-Content-Type-Options', 'nosniff')
  return new Response(response.body, { status: response.status, headers })
}
