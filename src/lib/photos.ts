/** Adresy zdjęć dołączonych do projektu: /zdjecia/<szerokość oryginału>/<nazwa>.jpg. Pliki przygotowuje deploy/zdjecia.mjs. */

const OWN = /^\/zdjecia\/(\d+)\/([^/]+)\.(?:jpg|webp)$/
/** Te same szerokości tworzy deploy/zdjecia.mjs. */
export const PHOTO_WIDTHS = [256, 480, 828, 1200]

export const isOwnPhoto = (src: unknown): src is string => typeof src === 'string' && OWN.test(src)

/** Zdjęcie studyjne, czyli wizualizacja modelu (src/seed/studio.ts), a nie fotografia. */
export const isStudioPhoto = (src: unknown): boolean => isOwnPhoto(src) && /-studio-[a-z-]+\.(?:jpg|webp)$/.test(src)

/** Najmniejszy gotowy plik, który wystarczy na podaną szerokość. */
export function photoLoader({ src, width }: { src: string; width: number }): string {
  const [, full, name] = OWN.exec(src) ?? []
  if (!full || !name) return src
  const size = PHOTO_WIDTHS.find((step) => step >= width && step < Number(full)) ?? Number(full)
  return `/zdjecia/${size}/${name}.webp`
}

type PhotoList = Record<string, number[]>
type MediaFile = { filename?: string | null; filesize?: number | null }

/** Adres zdjęcia z projektu albo `null`, gdy plik w bibliotece jest inny (wgrany lub podmieniony w panelu). */
export function ownPhotoUrl(list: PhotoList, { filename, filesize }: MediaFile): string | null {
  const [width, size] = (filename && list[filename]) || []
  return width && size === filesize ? `/zdjecia/${width}/${filename}` : null
}
