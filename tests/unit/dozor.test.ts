import { describe, expect, it } from 'vitest'

import { fabricSurcharge } from '@/lib/configurator'

import { possiblePrices, priceToday, promotionNotes, structuredPrices, supplierPrices } from '../../deploy/dozor.mjs'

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

  it('zgłasza promocje bez końca, kończące się i zakończone', () => {
    const sale = (saleEndsAt: string | null) => promotionNotes([{ ...product, salePrice: 3290, saleEndsAt }], now)[0]
    expect(sale(null)).toContain('nie ma daty końca')
    expect(sale('2027-01-02T10:00:00Z')).toContain('kończy się za 3 dni')
    expect(sale('2026-12-29T10:00:00Z')).toContain('się skończyła')
    expect(sale('2027-01-18T10:00:00Z')).toBeUndefined()
    expect(promotionNotes([product], now)).toEqual([])
  })

  it('czyta ceny z danych dla Google', () => {
    const page = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`
    expect(structuredPrices(page({ '@type': 'Product', offers: { price: '4500.00' } }))).toEqual([4500])
    expect(structuredPrices(page([{ '@type': 'ProductGroup', hasVariant: [{ offers: { price: 485 } }, { offers: { price: 520 } }] }]))).toEqual([485, 520])
    expect(structuredPrices(page({ '@type': 'BreadcrumbList' }))).toEqual([])
  })

  it('czyta tylko ceny, po których producent teraz sprzedaje', () => {
    const variants = [{ forSale: true, priceGross: 520, name: 'a]"[' }, { forSale: true, priceGross: 485 }, { forSale: false, priceGross: 1 }]
    expect(supplierPrices(`<script>var shopProductVariantList = ${JSON.stringify(variants)}; var x = [1]</script>`)).toEqual([485, 520])
    expect(supplierPrices('<html>inna strona</html>')).toBeNull()
  })
})
