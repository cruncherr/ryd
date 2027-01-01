import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { awaitsDimensions, isPurchasable } from '@/lib/catalog'
import { shownPrice } from '@/lib/configurator'
import { productFeed } from '@/lib/feed'
import { productJsonLd } from '@/lib/seo'
import type { Category, Fabric, Product, ShippingMethod } from '@/payload-types'

import { settings } from './fixtures'

const now = new Date('2027-01-04T10:00:00.000Z')
const boucle = { id: 4, name: 'Baloo', type: 'boucle', surchargePercent: 12, available: true, colors: [{ id: 'k', name: 'Kremowy', swatchColor: '#eeeeee', available: true }] } as unknown as Fabric
const photo = (name: string, fabricLink: unknown = null) => [{ id: 'v', name, swatchColor: '#eeeeee', available: true, fabricLink, images: [{ id: 1, url: '/api/media/file/a.jpg' }, { id: 2, url: '/api/media/file/b.jpg' }] }]

const bed = {
  id: 7,
  title: 'Łóżko <Kiruna> & co',
  slug: 'kiruna',
  shortDescription: 'Łóżko w bouclé.',
  price: 2590,
  availability: 'made_to_order',
  leadTime: 'Realizacja zamówienia: 3–5 tygodni',
  category: { id: 1, title: 'Łóżka', slug: 'lozka' },
  dimensions: { width: 190, depth: 230 },
  fabrics: [boucle],
  variants: photo('Kremowy', boucle),
} as unknown as Product

const mattress = {
  id: 9,
  title: 'Materac próbny',
  slug: 'materac-probny',
  price: 1000,
  salePrice: 900,
  saleStartsAt: '2027-01-01T00:00:00.000Z',
  saleEndsAt: '2099-01-31T22:59:00.000Z',
  availability: 'in_stock',
  resale: true,
  manufacturer: { name: 'Fabryka' },
  variants: photo('Biały'),
  sizes: [
    { width: 90, length: 200, priceDelta: 0, available: true },
    { width: 120, length: 200, priceDelta: 50, available: false },
    { width: 160, length: 200, priceDelta: 400, available: true },
  ],
} as unknown as Product

const shipping = [{ id: 1, name: 'Kurier', price: 199, priceMedium: 99, priceSmall: 19 }] as ShippingMethod[]

describe('plik produktów i dane dla wyszukiwarek', () => {
  const previous = process.env.NEXT_PUBLIC_SERVER_URL
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SERVER_URL = 'https://sklep.pl'
  })
  afterEach(() => {
    process.env.NEXT_PUBLIC_SERVER_URL = previous
  })

  it('mebel bez wymiarów jest w sklepie, ale nie w pliku dla Google i nie w sprzedaży', () => {
    const waiting = { ...bed, dimensions: {} } as Product
    expect(awaitsDimensions(waiting)).toBe(true)
    expect(isPurchasable(waiting)).toBe(false)
    expect(isPurchasable(bed)).toBe(true)
    // Materac ma rozmiary, a poduszka nie musi mieć wymiarów.
    expect(awaitsDimensions(mattress)).toBe(false)
    expect(awaitsDimensions({ ...waiting, category: { ...(bed.category as Category), slug: 'poduszki' } })).toBe(false)
    expect(productFeed([waiting], settings, shipping, now)).not.toContain('<item>')
  })

  it('podaje cenę widoczną po wejściu na stronę, razem z dopłatą za tkaninę ze zdjęć', () => {
    expect(shownPrice(bed, bed.price)).toBe(2900)
    expect((productJsonLd(bed, settings, shipping).offers as { price: string }).price).toBe('2900.00')
    const xml = productFeed([bed], settings, shipping, now)
    expect(xml).toContain('<g:price>2900.00 PLN</g:price>')
    expect(xml).toContain('<g:title>Łóżko &lt;Kiruna&gt; &amp; co</g:title>')
    expect(xml).toContain('<g:availability>backorder</g:availability>')
    expect(xml).toContain('<g:availability_date>2027-02-08</g:availability_date>')
    expect(xml).toContain('<g:additional_image_link>https://sklep.pl/api/media/file/b.jpg</g:additional_image_link>')
    // Dostawa dużego mebla jest osobną opłatą.
    expect(xml).toMatch(/<g:service>Kurier<\/g:service>\s*<g:price>199\.00 PLN/)
  })

  it('każdy dostępny rozmiar materaca to osobna pozycja z własną ceną i adresem', () => {
    const xml = productFeed([mattress], settings, shipping, now)
    expect(xml.match(/<item>/g)).toHaveLength(2)
    expect(xml).toContain('<g:id>9-160x200</g:id>')
    expect(xml).toContain('<g:item_group_id>9</g:item_group_id>')
    expect(xml).toContain('<g:link>https://sklep.pl/produkt/materac-probny?rozmiar=160x200</g:link>')
    expect(xml).toContain('<g:price>1400.00 PLN</g:price>')
    expect(xml).toContain('<g:sale_price>1300.00 PLN</g:sale_price>')
    expect(xml).toContain('<g:sale_price_effective_date>2027-01-01T00:00:00Z/2099-01-31T22:59:00Z</g:sale_price_effective_date>')
    expect(xml).toContain('<g:brand>Fabryka</g:brand>')
    expect(xml).not.toContain('identifier_exists')

    const data = productJsonLd(mattress, settings, shipping) as { '@type': string; hasVariant: Array<{ size: string; offers: { url: string } }> }
    expect(data['@type']).toBe('ProductGroup')
    expect(data.hasVariant.map((item) => item.size)).toEqual(['90 × 200 cm', '160 × 200 cm'])
    expect(data.hasVariant[1]?.offers.url).toBe('https://sklep.pl/produkt/materac-probny?rozmiar=160x200')
  })

  it('pusty sklep daje poprawny, pusty plik', () => {
    const xml = productFeed([], settings, [], now)
    expect(xml).toContain('<channel>')
    expect(xml).not.toContain('<item>')
  })
})
