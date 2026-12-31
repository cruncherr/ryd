import type { NextRequest } from 'next/server'

import { getPayloadClient } from '@/lib/payload'
import { getOwner } from '@/lib/production/session'
import { MAX_UPLOAD, normalizePhoto } from '@/lib/projects/photos'

const refuse = (message: string, status: number) => Response.json({ message }, { status })

/** Dodaje zdjęcie do projektu. Przeglądarka zmniejsza je wcześniej; tu sprawdzamy, czy to naprawdę obraz. */
export async function POST(request: NextRequest, { params }: RouteContext<'/praca/projekty/[id]/zdjecia-pliki'>): Promise<Response> {
  if (!(await getOwner())) return refuse('Sesja wygasła. Zaloguj się ponownie.', 401)
  // Zdjęcie przyjmujemy tylko z tej samej strony.
  if (request.headers.get('sec-fetch-site') !== null && request.headers.get('sec-fetch-site') !== 'same-origin') return refuse('Niedozwolone źródło.', 403)
  const id = Number((await params).id)
  const payload = await getPayloadClient()
  const project = Number.isInteger(id) ? await payload.findByID({ collection: 'projects', id, depth: 0, disableErrors: true, select: { title: true } }) : null
  if (!project) return refuse('Nie ma takiego projektu.', 404)
  if (Number(request.headers.get('content-length') ?? 0) > MAX_UPLOAD) return refuse('Zdjęcie jest za duże (najwyżej 4 MB).', 413)
  const data = Buffer.from(await request.arrayBuffer())
  if (data.byteLength > MAX_UPLOAD) return refuse('Zdjęcie jest za duże (najwyżej 4 MB).', 413)
  const photo = await normalizePhoto(data)
  if (!photo) return refuse('Tego pliku nie da się otworzyć jako zdjęcia. Wybierz JPG, PNG lub WebP.', 415)
  const doc = await payload.create({ collection: 'project-files', data: { project: id, marks: [] }, file: { data: photo, mimetype: 'image/jpeg', name: `projekt-${id}-${crypto.randomUUID()}.jpg`, size: photo.byteLength }, depth: 0 })
  return Response.json({ id: doc.id })
}
