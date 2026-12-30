import config from '@payload-config'
import { REST_GET } from '@payloadcms/next/routes'

import { getPayloadClient } from '@/lib/payload'
import { getViewer } from '@/lib/production/session'

const file = REST_GET(config)

/** Rysunek warsztatowy: plik nie jest publiczny, więc otwieramy go z uprawnieniami zalogowanej osoby. */
export async function GET(_request: Request, { params }: RouteContext<'/praca/plik/[id]'>): Promise<Response> {
  const viewer = await getViewer()
  if (!viewer) return new Response('Zaloguj się na stronie /praca.', { status: 401 })
  const id = Number((await params).id)
  const payload = await getPayloadClient()
  const doc = Number.isInteger(id) ? await payload.findByID({ collection: 'workshop-files', id, depth: 0, disableErrors: true }) : null
  if (!doc?.filename) return new Response('Nie ma takiego pliku.', { status: 404 })
  const url = new URL(`/api/workshop-files/file/${encodeURIComponent(doc.filename)}`, payload.config.serverURL || 'http://localhost')
  const response = await file(new Request(url, { headers: { Authorization: `JWT ${viewer.token}` } }), {
    params: Promise.resolve({ slug: ['workshop-files', 'file', doc.filename] }),
  })
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'private, no-store')
  headers.set('X-Content-Type-Options', 'nosniff')
  return new Response(response.body, { status: response.status, headers })
}
