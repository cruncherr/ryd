import { describe, expect, it } from 'vitest'

import { priceView } from '@/lib/catalog'
import { applyListing, filterCounts, listingHref, parseFilter, sortByPrice } from '@/lib/listing'
import { effectivePrice, saleActive } from '@/lib/money'
import { lowestPriceBefore, reductionStart } from '@/lib/priceHistory'
import type { Product } from '@/payload-types'

const at = (iso: string) => new Date(iso)

describe('promocja z terminem', () => {
  const product = { price: 3690, salePrice: 3290, saleStartsAt: '2026-12-01T08:00:00.000Z', saleEndsAt: '2026-12-15T23:00:00.000Z' }

  it('obowiązuje tylko między początkiem a końcem', () => {
    expect(effectivePrice(product, at('2026-11-30T12:00:00Z'))).toBe(3690)
    expect(effectivePrice(product, at('2026-12-01T08:00:00Z'))).toBe(3290)
    expect(effectivePrice(product, at('2026-12-10T12:00:00Z'))).toBe(3290)
    expect(effectivePrice(product, at('2026-12-15T23:00:00Z'))).toBe(3690)
  })

  it('bez dat działa jak dotąd, a wyższa „promocja” nie obowiązuje nigdy', () => {
    expect(saleActive({ price: 3690, salePrice: 3290 })).toBe(true)
    expect(saleActive({ price: 3690, salePrice: 3990 })).toBe(false)
    expect(saleActive({ price: 3690, salePrice: null })).toBe(false)
  })

  it('po końcu promocji karta pokazuje cenę regularną bez przekreślenia', () => {
    const view = priceView({ ...product, priceHistory: [] }, at('2026-12-20T00:00:00Z'))
    expect(view).toEqual({ current: 3690, regular: null, lowest30: null, saleEndsAt: null })
  })
})

describe('najniższa cena z 30 dni przed obniżką', () => {
  const history = [
    { date: '2026-10-01T00:00:00.000Z', price: 3690 },
    { date: '2026-11-10T00:00:00.000Z', price: 3490 },
    { date: '2026-11-20T00:00:00.000Z', price: 3690 },
  ]

  it('liczy ceny z 30 dni przed zaplanowanym początkiem promocji', () => {
    expect(lowestPriceBefore(history, at('2026-12-01T00:00:00Z'))).toBe(3490)
    // 30 dni przed 25 grudnia: od 25 listopada obowiązywała już cena 3690.
    expect(lowestPriceBefore(history, at('2026-12-25T00:00:00Z'))).toBe(3690)
  })

  it('początek obniżki: zaplanowana data albo chwila wpisania ceny promocyjnej do historii', () => {
    expect(reductionStart(history, 3290, '2026-12-01T00:00:00.000Z').toISOString()).toBe('2026-12-01T00:00:00.000Z')
    const withSale = [...history, { date: '2026-12-05T00:00:00.000Z', price: 3290 }]
    expect(reductionStart(withSale, 3290, null).toISOString()).toBe('2026-12-05T00:00:00.000Z')
  })

  it('karta produktu w promocji pokazuje oszczędność względem ceny regularnej i najniższą cenę', () => {
    const view = priceView(
      { price: 3690, salePrice: 3290, saleStartsAt: '2026-12-01T00:00:00.000Z', saleEndsAt: '2026-12-31T00:00:00.000Z', priceHistory: history },
      at('2026-12-10T00:00:00Z'),
    )
    expect(view).toMatchObject({ current: 3290, regular: 3690, lowest30: 3490, saleEndsAt: '2026-12-31T00:00:00.000Z' })
  })
})

describe('filtry i sortowanie listy', () => {
  const make = (id: number, title: string, price: number, extra: Partial<Product> = {}) =>
    ({ id, title, price, availability: 'made_to_order', variants: [], ...extra }) as unknown as Product
  const products = [
    make(1, 'Bergen', 4290),
    make(2, 'Lund', 3690, { salePrice: 2990 }),
    make(3, 'Visby', 3290, { availability: 'in_stock' }),
  ]

  it('rozpoznaje tylko znane filtry', () => {
    expect(parseFilter('promocje')).toBe('promocje')
    expect(parseFilter(['od-reki'])).toBe('od-reki')
    expect(parseFilter('cokolwiek')).toBeNull()
  })

  it('filtruje promocje i produkty od ręki oraz liczy je przed filtrowaniem', () => {
    expect(applyListing(products, { filter: 'promocje', facets: {} }).map((product) => product.title)).toEqual(['Lund'])
    expect(applyListing(products, { filter: 'od-reki', facets: {} }).map((product) => product.title)).toEqual(['Visby'])
    expect(filterCounts(products)).toEqual({ promocje: 1, 'od-reki': 1 })
  })

  it('sortuje po cenie, którą klient faktycznie zapłaci', () => {
    expect(sortByPrice(products, 'cena-rosnaco').map((product) => product.title)).toEqual(['Lund', 'Visby', 'Bergen'])
    expect(sortByPrice(products, 'cena-malejaco').map((product) => product.title)).toEqual(['Bergen', 'Visby', 'Lund'])
  })

  it('odnośniki zachowują filtr i sortowanie', () => {
    expect(listingHref('/sklep', { filter: 'promocje', sort: 'cena-rosnaco' })).toBe('/sklep?filtr=promocje&sortuj=cena-rosnaco')
    expect(listingHref('/sklep/sofy', { sort: 'domyslnie' })).toBe('/sklep/sofy')
  })
})
