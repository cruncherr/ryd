import { asCategory, categoryPath, primaryImage, priceView, productPath } from '@/lib/catalog'
import { configOptions, lowestConfiguredPrice, priceVaries } from '@/lib/configurator'
import { FABRIC_TYPES, labelOf, ROOMS } from '@/lib/constants'
import { getCategories, getProducts } from '@/lib/queries'
import { colorFamily } from '@/lib/search'
import type { Product } from '@/payload-types'

import type { CatalogIndex, CatalogItem } from './catalogTypes'

/** Najniższa cena modelu w dowolnej konfiguracji — do kart, kafelków i podpowiedzi. */
export function fromPrice(product: Product): { price: number; from: boolean } {
  const options = configOptions(product)
  const base = priceView(product).current
  return priceVaries(options) ? { price: lowestConfiguredPrice(base, options), from: true } : { price: base, from: false }
}

export function catalogItem(product: Product): CatalogItem {
  const options = configOptions(product)
  const view = priceView(product)
  const { price, from } = fromPrice(product)
  const category = asCategory(product.category)
  const image = primaryImage(product)
  const variants = product.variants ?? []

  const keywords = [
    product.shortDescription,
    // Kolory ze zdjęć: nazwa i rodzina koloru („zielony”), żeby można było szukać słowem.
    ...variants.flatMap((variant) => [variant.name, variant.fabric, colorFamily(variant.swatchColor)]),
    ...options.fabrics.flatMap((fabric) => [fabric.name, labelOf(FABRIC_TYPES, fabric.type)]),
    ...(category?.rooms ?? []).map((room) => ROOMS.find((item) => item.value === room)?.label),
    ...(product.features ?? []).map((feature) => feature.title),
    ...(product.specs ?? []).map((spec) => (spec.value.trim().toLowerCase() === 'nie' ? null : `${spec.label} ${spec.value}`)),
    ...(options.sizes ?? []).filter((size) => size.available).map((size) => `${size.width}x${size.length} ${size.width} ${size.length}`),
    product.dimensions?.sleepWidth ? `${product.dimensions.sleepWidth} ${product.dimensions.sleepLength ?? ''}` : null,
  ]
    .filter(Boolean)
    .join(' ')

  return {
    id: product.id,
    title: product.title,
    category: category?.title ?? '',
    href: productPath(product),
    price,
    from,
    regular: view.regular !== null ? lowestConfiguredPrice(view.regular, options) : null,
    lowest30: view.lowest30 !== null ? lowestConfiguredPrice(view.lowest30, options) : null,
    imageUrl: image?.url ?? null,
    imageAlt: image?.alt?.trim() || product.title,
    colorCount: options.fabrics.reduce((sum, fabric) => sum + fabric.colors.filter((color) => color.available).length, 0),
    unavailable: product.availability === 'unavailable',
    keywords,
  }
}

export async function getCatalogIndex(): Promise<CatalogIndex> {
  const [products, categories] = await Promise.all([getProducts(), getCategories()])
  return {
    items: products.map(catalogItem),
    categories: categories.map((category) => ({ title: category.title, href: categoryPath(category), count: category.productCount })),
  }
}
