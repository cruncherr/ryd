import type { Payload } from 'payload'

import { awaitsDimensions } from '@/lib/catalog'
import { modelSlugs } from '@/lib/models3d'
import { isEstimated } from '@/lib/productInfo'
import type { Product } from '@/payload-types'

/** Kategorie, w których mebel ma też wymiar spania. */
export const SLEEPING = ['sofy', 'narozniki', 'lozka']

/** Wszystkie meble z modelem 3D, także szkice. */
export async function loadModelled(payload: Payload): Promise<Product[]> {
  const { docs } = await payload.find({ collection: 'products', draft: true, depth: 1, pagination: false, sort: 'sortOrder', where: { slug: { in: modelSlugs() } } })
  return docs
}

/** Meble ze zdjęciem, którym brakuje tylko wymiarów. Razem ze szkicami, bo po wpisaniu mogą od razu trafić do sklepu. */
export async function loadUnmeasured(payload: Payload): Promise<Product[]> {
  const { docs } = await payload.find({ collection: 'products', draft: true, depth: 1, pagination: false, sort: 'sortOrder', where: { or: [{ 'dimensions.width': { exists: false } }, { 'dimensions.depth': { exists: false } }] } })
  return docs.filter((product) => awaitsDimensions(product) && product.variants?.some((variant) => variant.images?.length))
}

/** Meble w sprzedaży z wymiarami „ok.”: szef mierzy je przy okazji, a sklep działa już teraz. */
export async function loadEstimated(payload: Payload): Promise<Product[]> {
  const { docs } = await payload.find({ collection: 'products', draft: true, depth: 1, pagination: false, sort: 'sortOrder', where: { 'dimensions.estimated': { equals: true } } })
  return docs.filter(isEstimated)
}
