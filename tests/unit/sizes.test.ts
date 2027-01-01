import { describe, expect, it } from 'vitest'

import { configForMatch, configKey, configLine, configOptions, configSummary, configuredPrice, hasConfigurator, lowestConfiguredPrice, priceVaries, resolveConfig, toLineConfig } from '@/lib/configurator'
import { applyListing, facetViews, NO_FILTERS } from '@/lib/listing'
import { isMattress, pickMatches } from '@/lib/matching'
import { groupSupplierItems } from '@/lib/production/board'
import { dimensionRows, furnitureKind, isBed, keyDimensions } from '@/lib/productInfo'
import type { Order, Product } from '@/payload-types'

const product = (data: Partial<Product>): Product => ({ id: 1, title: 'x', slug: 'x', price: 1000, availability: 'made_to_order', variants: [{ id: 'v', name: 'Biały', swatchColor: '#ffffff' }], ...data }) as Product

const mattress = product({
  id: 10,
  price: 800,
  category: { id: 5, slug: 'materace', rooms: ['sypialnia'] } as Product['category'],
  dimensions: { height: 24 },
  sizes: [
    { id: 'a', width: 80, length: 200, priceDelta: 0, available: false },
    { id: 'b', width: 90, length: 200, priceDelta: 50, available: true },
    { id: 'c', width: 160, length: 200, priceDelta: 400, available: true },
  ],
})
const bed = (id: number, width: number) =>
  product({ id, category: { id: 6, slug: 'lozka', rooms: ['sypialnia'] } as Product['category'], dimensions: { width: width + 15, depth: 215, height: 110, sleepWidth: width, sleepLength: 200 } })

describe('rozmiary materaca', () => {
  const options = configOptions(mattress)

  it('cena zależy od rozmiaru, a na liście widać najniższą dostępną', () => {
    expect(hasConfigurator(options)).toBe(true)
    expect(resolveConfig(options, {})?.size?.id).toBe('90x200')
    expect(configuredPrice(800, resolveConfig(options, { mattress: '160x200' }))).toBe(1200)
    expect(lowestConfiguredPrice(800, options)).toBe(850)
    expect(priceVaries(options)).toBe(true)
  })

  it('niedostępnego i nieznanego rozmiaru nie da się zamówić', () => {
    expect(resolveConfig(options, { mattress: '80x200' })).toBeNull()
    expect(resolveConfig(options, { mattress: 'z' })).toBeNull()
  })

  it('dwa rozmiary to dwie pozycje koszyka, opisane słowami', () => {
    const small = resolveConfig(options, {})!
    const large = resolveConfig(options, { mattress: '160x200' })!
    expect(configKey(toLineConfig(small))).not.toBe(configKey(toLineConfig(large)))
    expect(configSummary(large)).toEqual([{ label: 'Rozmiar', value: '160 × 200 cm' }])
    expect(configLine(large)).toBe('160 × 200 cm')
  })

  it('dobiera materac do łóżka w tym samym rozmiarze i odwrotnie', () => {
    const all = [mattress, bed(20, 160), bed(21, 140)]
    expect(isMattress(mattress)).toBe(true)
    expect(isBed(bed(20, 160))).toBe(true)
    expect(pickMatches(bed(20, 160), all).map((item) => item.id)).toEqual([10])
    expect(pickMatches(bed(21, 140), all)).toEqual([])
    expect(pickMatches(mattress, all).map((item) => item.id)).toEqual([20])
    expect(configForMatch(options, [], { sleep: { width: 160, length: 200 } })).toEqual({ mattress: '160x200' })
  })

  it('filtr rozmiaru widzi tylko rozmiary w sprzedaży', () => {
    const list = [mattress, bed(20, 160)]
    const by = (value: string) => applyListing(list, { ...NO_FILTERS, facets: { materac: value } }).map((item) => item.id)
    expect(by('160x200')).toEqual([10, 20])
    expect(by('90x200')).toEqual([10])
    expect(by('80x200')).toEqual([])
    expect(facetViews([mattress], NO_FILTERS).some((facet) => facet.param === 'szerokosc')).toBe(false)
  })

  it('w danych produktu są rozmiary i wysokość, bez jednej szerokości', () => {
    expect(keyDimensions(mattress)).toEqual([{ label: 'Wysokość', value: '24 cm' }])
    expect(dimensionRows(mattress.dimensions, furnitureKind(mattress), mattress.sizes)).toEqual([
      { label: 'Wysokość', value: '24 cm' },
      { label: 'Rozmiary', value: '90\u00a0×\u00a0200\u00a0cm, 160\u00a0×\u00a0200\u00a0cm' },
    ])
  })
})

it('lista „Zamów u dostawcy” sumuje te same produkty z różnych zamówień', () => {
  const item = (id: number, variantName: string, quantity: number) => ({ product: id, title: `Materac ${id}`, variantName, quantity }) as Order['items'][number]
  const orders = [
    { orderNumber: 'VEL-1', items: [item(10, '160 × 200 cm', 1), item(99, 'Zielony', 1)] },
    { orderNumber: 'VEL-2', items: [item(10, '160 × 200 cm', 2), item(10, '90 × 200 cm', 1)] },
  ]
  expect(groupSupplierItems(orders, new Map([[10, { supplier: 'FDM', code: 'M-1' }]])).map(({ code, option, quantity, orders: list }) => [code, option, quantity, list])).toEqual([
    ['M-1', '160 × 200 cm', 3, ['VEL-1', 'VEL-2']],
    ['M-1', '90 × 200 cm', 1, ['VEL-2']],
  ])
})
