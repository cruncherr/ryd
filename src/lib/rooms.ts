import { ROOMS, type Room } from '@/lib/constants'
import type { Category } from '@/payload-types'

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
