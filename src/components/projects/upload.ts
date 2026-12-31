/** Obrazy projektu: zmniejszenie w przeglądarce i wysyłka. */

/** Tyle samo co limit na serwerze. */
const LIMIT = 4 * 1024 * 1024
export const PAGE_SIDE = 3600
const PHOTO_SIDE = 2400

const encode = (canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> => new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))

export async function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  for (const quality of [0.86, 0.72, 0.55]) {
    const blob = await encode(canvas, quality)
    if (blob && blob.size <= LIMIT) return blob
  }
  throw new Error('Obraz jest za duży.')
}

type Area = { x: number; y: number; width: number; height: number }

/** Rysuje obraz albo jego fragment (w ułamkach) na białym tle. */
export function draw(source: ImageBitmap | HTMLImageElement, size: { width: number; height: number }, side: number, area: Area = { x: 0, y: 0, width: 1, height: 1 }): HTMLCanvasElement {
  const width = size.width * area.width
  const height = size.height * area.height
  const scale = Math.min(1, side / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Brak pamięci na obraz.')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(source, size.width * area.x, size.height * area.y, width, height, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Zdjęcie z telefonu ma kilkanaście megabajtów — zmniejszamy je przed wysłaniem. Czego przeglądarka nie otworzy, oceni serwer. */
export async function shrink(file: File): Promise<Blob> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return file
  }
  try {
    return await toJpeg(draw(bitmap, bitmap, PHOTO_SIDE))
  } finally {
    bitmap.close()
  }
}

/** Zwraca komunikat błędu albo `null`, gdy zdjęcie jest już w projekcie. */
export async function send(projectId: number, image: Blob): Promise<string | null> {
  try {
    const response = await fetch(`/praca/projekty/${projectId}/zdjecia-pliki`, { method: 'POST', body: image, headers: { 'Content-Type': 'application/octet-stream' } })
    if (response.ok) return null
    const answer = (await response.json().catch(() => null)) as { message?: string } | null
    return answer?.message ?? 'Nie udało się dodać zdjęcia.'
  } catch {
    return 'Nie udało się wysłać zdjęcia. Sprawdź internet i spróbuj ponownie.'
  }
}
