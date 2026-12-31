import { describe, expect, it } from 'vitest'

import { fabricSurcharge } from '@/lib/configurator'

import { possiblePrices, priceToday, promotionNotes, structuredPrices } from '../../deploy/dozor.mjs'

const now = new Date('2026-12-30T10:00:00Z')
const product = { title: 'Sofa', price: 3690, salePrice: null as number | null, saleStartsAt: null as string | null, saleEndsAt: null as string | null, variants: [{ fabricLink: 1 }], sizes: [] as Array<{ priceDelta: number }> }

describe('codzienny dozór', () => {
  it('liczy cenę promocyjną tylko w jej terminie', () => {
    const sale = { ...product, salePrice: 3290, saleStartsAt: '2026-12-01T00:00:00Z', saleEndsAt: '2027-01-18T00:00:00Z' }
    expect(priceToday(product, now)).toBe(3690)
    expect(priceToday(sale, now)).toBe(3290)
    expect(priceToday(sale, new Date('2026-11-30T10:00:00Z'))).toBe(3690)
    expect(priceToday(sale, new Date('2027-01-18T00:00:00Z'))).toBe(3690)
  })

  it('zna dopłatę za tkaninę taką samą jak sklep i dopłatę za rozmiar', () => {
    for (const [price, percent] of [[4290, 5], [990, 8], [349, 12], [3690, 0]] as const) {
      expect(possiblePrices({ ...product, price }, new Map([[1, percent]]), now)).toEqual(new Set([price, price + fabricSurcharge(price, percent)]))
    }
    expect([...possiblePrices({ ...product, price: 94, sizes: [{ priceDelta: 0 }, { priceDelta: 10 }] }, new Map(), now)]).toEqual([94, 104])
  })

  it('opisuje kampanie jednym zdaniem: trwające, nadchodzące, zakończone i bez terminu', () => {
    const sale = (saleEndsAt: string | null, saleStartsAt: string | null = null) => ({ ...product, salePrice: 3290, saleStartsAt, saleEndsAt })
    expect(promotionNotes([sale(null)], now)[0]).toContain('nie ma daty końca')
    expect(promotionNotes([sale('2027-01-18T10:00:00Z', '2026-12-28T10:00:00Z'), sale('2027-01-18T10:00:00Z', '2026-12-28T10:00:00Z')], now)).toEqual(['Trwa promocja do 18 stycznia: 2 produkty.'])
    expect(promotionNotes([sale('2027-01-18T10:00:00Z', '2027-01-02T10:00:00Z')], now)[0]).toContain('Od 2 stycznia promocja obejmie')
    expect(promotionNotes([sale('2026-12-29T10:00:00Z')], now)[0]).toContain('już minęła')
    expect(promotionNotes([product], now)).toEqual([])
  })

  it('czyta ceny z danych dla Google', () => {
    const page = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`
    expect(structuredPrices(page({ '@type': 'Product', offers: { price: '4500.00' } }))).toEqual([4500])
    expect(structuredPrices(page([{ '@type': 'ProductGroup', hasVariant: [{ offers: { price: 485 } }, { offers: { price: 520 } }] }]))).toEqual([485, 520])
    expect(structuredPrices(page({ '@type': 'BreadcrumbList' }))).toEqual([])
  })
})
