import { asCategory, isPurchasable } from '@/lib/catalog'
import { photoVariants } from '@/lib/configurator'
import type { Product } from '@/payload-types'

/**
 * „Dobierz do kompletu”. Najpierw produkty wskazane w panelu; gdy sprzedawca nic nie wskazał —
 * meble do tego samego pomieszczenia z innych kategorii, najchętniej pokazane w tej samej tkaninie.
 */

const MAX_MATCHES = 4

/** Materac: jego wymiar to jednocześnie powierzchnia spania. */
export function isMattress(product: Pick<Product, 'dimensions'>): boolean {
  const size = product.dimensions
  return Boolean(size?.width && size.depth && size.width === size.sleepWidth && size.depth === size.sleepLength)
}

/** Materac pasuje tylko do łóżka w swoim rozmiarze (i odwrotnie). */
function sameBedSize(a: Product, b: Product): boolean {
  return Boolean(a.dimensions?.sleepWidth) && a.dimensions?.sleepWidth === b.dimensions?.sleepWidth && a.dimensions?.sleepLength === b.dimensions?.sleepLength
}

function score(product: Product, candidate: Product): number {
  if (isMattress(candidate) || isMattress(product)) return sameBedSize(product, candidate) ? 10 : -1
  const mine = photoVariants(product)
  const theirs = photoVariants(candidate)
  const sameColor = mine.some((a) => a.fabricLinkId !== null && theirs.some((b) => b.fabricLinkId === a.fabricLinkId && b.name === a.name))
  if (sameColor) return 4
  return mine.some((a) => a.fabricLinkId !== null && theirs.some((b) => b.fabricLinkId === a.fabricLinkId)) ? 2 : 1
}

export function pickMatches(product: Product, all: Product[], limit: number = MAX_MATCHES): Product[] {
  const available = new Map(all.filter((item) => item.id !== product.id && isPurchasable(item)).map((item) => [item.id, item]))

  const chosen = (product.matches ?? [])
    .map((item) => available.get(typeof item === 'object' ? item.id : item))
    .filter((item): item is Product => Boolean(item))
  if (chosen.length > 0) return chosen.slice(0, limit)

  const category = asCategory(product.category)
  const rooms = new Set(category?.rooms ?? [])
  const candidates = [...available.values()]
    .filter((item) => {
      const other = asCategory(item.category)
      return Boolean(other) && other?.id !== category?.id && (other?.rooms ?? []).some((room) => rooms.has(room))
    })
    .map((item, index) => ({ item, index, score: score(product, item) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)

  // Po jednym produkcie z każdej kategorii — komplet ma być różnorodny.
  const seen = new Set<number>()
  const result: Product[] = []
  for (const { item } of candidates) {
    const id = asCategory(item.category)?.id
    if (id === undefined || seen.has(id)) continue
    seen.add(id)
    result.push(item)
    if (result.length === limit) break
  }
  return result
}
