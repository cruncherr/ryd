import { asCategory, primaryImage } from '@/lib/catalog'
import { ROOMS, type Room } from '@/lib/constants'
import type { Category, Media, Product } from '@/payload-types'

export type RoomInfo = (typeof ROOMS)[number]

export const roomPath = (room: Room): string => `/pomieszczenie/${room}`

export function findRoom(value: string): RoomInfo | null {
  return ROOMS.find((room) => room.value === value) ?? null
}

/** Pomieszczenia, które mają choć jedną kategorię z produktami, razem z tymi kategoriami. */
export function roomsWithCategories<T extends Pick<Category, 'rooms'>>(categories: T[]): Array<RoomInfo & { categories: T[] }> {
  return ROOMS.map((room) => ({ ...room, categories: categories.filter((category) => category.rooms?.includes(room.value)) })).filter(
    (room) => room.categories.length > 0,
  )
}

/** Dwa działy, których meble razem najlepiej pokazują pomieszczenie. */
const PAIRS: Record<Room, [string, string]> = {
  salon: ['sofy', 'fotele'],
  sypialnia: ['lozka', 'lawki'],
  jadalnia: ['krzesla', 'krzesla'],
  przedpokoj: ['lawki', 'pufy'],
}

/**
 * Zdjęcia kafelka pomieszczenia: dwa meble z bieżącej oferty, więc kafelek nigdy nie pokazuje czegoś, czego już nie ma.
 * `shown` to zdjęcia widoczne wyżej na stronie — bierzemy inne, dopóki się da.
 */
export function roomPhotos(room: { value: Room; categories: Array<Pick<Category, 'slug'>> }, products: Product[], shown: Set<number | undefined>): Media[] {
  const photos: Media[] = []
  const slugs = [...PAIRS[room.value], ...room.categories.map((category) => category.slug)]
  for (const slug of slugs) {
    if (photos.length === 2) break
    const images = products.filter((product) => asCategory(product.category)?.slug === slug).flatMap((product) => primaryImage(product) ?? [])
    const unused = images.filter((image) => !photos.includes(image))
    const image = unused.find((item) => !shown.has(item.id)) ?? unused[0]
    if (image) photos.push(image)
  }
  return photos
}
