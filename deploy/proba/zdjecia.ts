import { marksSvg, type Mark } from '@/lib/projects/marks'

import { getPayloadClient } from './baza'

/** Zdjęcia wersji próbnej leżą w pamięci przeglądarki. */

const urls = new Map<number, string>()
export const photoUrl = (_projectId: number, photoId: number): string => urls.get(photoId) ?? ''

/** Strony odczytują zdjęcia z bazy, a obraz potrzebuje adresu — przygotowujemy go przed pokazaniem strony. */
export async function preparePhotos(project: number): Promise<void> {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({ collection: 'project-files', where: { project: { equals: project } } })
  for (const doc of docs) if (!urls.has(doc.id)) urls.set(doc.id, URL.createObjectURL(doc.blob as Blob))
}

export async function addPhoto(project: number, blob: Blob): Promise<boolean> {
  try {
    const bitmap = await createImageBitmap(blob)
    const { width, height } = bitmap
    bitmap.close()
    const payload = await getPayloadClient()
    await payload.create({ collection: 'project-files', data: { project, blob, width, height, marks: [] } })
    return true
  } catch {
    return false
  }
}

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })

/** Obraz z naniesionymi wymiarami, taki sam jak w panelu. */
export async function photoForReading(_payload: unknown, file: { id: number; width: number; height: number }, marks: Mark[]): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas')
  canvas.width = file.width
  canvas.height = file.height
  const context = canvas.getContext('2d')!
  context.drawImage(await loadImage(photoUrl(0, file.id)), 0, 0)
  if (marks.length) context.drawImage(await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(marksSvg(marks, file.width, file.height))}`), 0, 0, file.width, file.height)
  return canvas
}
