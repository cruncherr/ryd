import config from '@payload-config'
import { REST_GET } from '@payloadcms/next/routes'
import type { Payload } from 'payload'
import sharp from 'sharp'

import { getOwner } from '@/lib/production/session'
import type { ProjectFile } from '@/payload-types'

import { marksSvg, type Mark } from './marks'

export const MAX_UPLOAD = 4 * 1024 * 1024
/** Rysunek architekta formatu A3 musi zostać czytelny po powiększeniu. */
const SIDE = 3600

/** Zdjęcie do zapisania: obrócone jak trzeba, zmniejszone i bez metadanych (w tym miejsca wykonania). `null`, gdy to nie zdjęcie. */
export async function normalizePhoto(data: Buffer): Promise<Buffer | null> {
  try {
    return await sharp(data, { limitInputPixels: 80_000_000 }).rotate().resize({ width: SIDE, height: SIDE, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 86 }).toBuffer()
  } catch {
    return null
  }
}

const serve = REST_GET(config)

/** Plik z magazynu z uprawnieniami właściciela — działa tak samo lokalnie i na hostingu. */
export async function photoResponse(payload: Payload, file: Pick<ProjectFile, 'filename'>): Promise<Response> {
  const owner = await getOwner()
  if (!owner) return new Response('Brak dostępu.', { status: 403 })
  if (!file.filename) return new Response('Nie ma takiego pliku.', { status: 404 })
  const url = new URL(`/api/project-files/file/${encodeURIComponent(file.filename)}`, payload.config.serverURL || 'http://localhost')
  return serve(new Request(url, { headers: { Authorization: `JWT ${owner.token}` } }), { params: Promise.resolve({ slug: ['project-files', 'file', file.filename] }) })
}

/** Obraz do odczytu: samo zdjęcie z naniesionymi wymiarami, bez nazwy pliku i danych klienta. */
export async function photoForReading(payload: Payload, file: ProjectFile, marks: Mark[]): Promise<Uint8Array> {
  const response = await photoResponse(payload, file)
  if (!response.ok) throw new Error(`Plik zdjęcia niedostępny (${response.status})`)
  const source = Buffer.from(await response.arrayBuffer())
  const { data, info } = await sharp(source).resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).toBuffer({ resolveWithObject: true })
  const image = sharp(data)
  return marks.length ? image.composite([{ input: Buffer.from(marksSvg(marks, info.width, info.height)) }]).jpeg({ quality: 86 }).toBuffer() : image.jpeg({ quality: 86 }).toBuffer()
}
