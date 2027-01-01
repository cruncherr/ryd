import { describe, expect, it } from 'vitest'

import { formatWindow, readyWindow } from '@/lib/delivery'
import { applyListing, facetViews, listingHref, parseListing } from '@/lib/listing'
import { isMattress, pickMatches } from '@/lib/matching'
import { roomsWithCategories } from '@/lib/rooms'
import { colorFamily, normalizeText, searchDocs } from '@/lib/search'
import { CATALOG, CATALOG_CATEGORIES, EXISTING_MATCHES } from '@/seed/catalog'
import type { Category, Product } from '@/payload-types'

describe('wyszukiwarka', () => {
  const docs = [
    { title: 'Fotel uszak Falun', category: 'Fotele', keywords: 'zielony 2225 Magic Velvet welur salon sypialnia' },
    { title: 'Łóżko tapicerowane Molde', category: 'Łóżka tapicerowane', keywords: 'zielony sypialnia' },
    { title: 'Sofa rozkładana Lund', category: 'Sofy', keywords: 'granatowy niebieski salon funkcja spania' },
    { title: 'Narożnik Stavanger', category: 'Narożniki', keywords: 'szary salon' },
    { title: 'Pufa Tromso', category: 'Pufy i podnóżki', keywords: 'kremowy boucle' },
    { title: 'Stoliki kawowe Ask', category: 'Stoliki i stoły', keywords: 'dąb salon' },
  ]
  const titles = (query: string) => searchDocs(docs, query).map((doc) => doc.title.split(' ').pop())

  it('nie wymaga polskich znaków ani dokładnej formy słowa', () => {
    expect(normalizeText('Łóżko ŻÓŁTE')).toBe('lozko zolte')
    expect(titles('lozko')).toEqual(['Molde'])
    expect(titles('łóżka')).toEqual(['Molde'])
    expect(titles('fotele')).toEqual(['Falun'])
    expect(titles('zielona')).toEqual(['Falun', 'Molde'])
  })

  it('rozumie potoczne nazwy i numer koloru', () => {
    expect(titles('kanapa')).toEqual(['Lund'])
    expect(titles('rogówka')).toEqual(['Stavanger'])
    expect(titles('2225')).toEqual(['Falun'])
  })

  it('łączy słowa i nie zgaduje na siłę', () => {
    expect(titles('zielony fotel do salonu')).toEqual(['Falun'])
    expect(titles('fotel granatowy')).toEqual([])
    expect(titles('lodówka')).toEqual([])
    expect(titles('   ')).toEqual([])
  })

  it('nazywa kolory próbek', () => {
    expect(colorFamily('#07453A')).toBe('zielony')
    expect(colorFamily('#E1D3C5')).toBe('kremowy')
    expect(colorFamily('#A9A9A7')).toBe('szary')
    expect(colorFamily('#123A70')).toContain('niebieski')
    expect(colorFamily('zielony')).toBeNull()
  })
})

describe('termin wysyłki', () => {
  const now = new Date(2026, 11, 28, 12)

  it('liczy zakres dat z czasu realizacji', () => {
    expect(formatWindow(readyWindow('Realizacja zamówienia: 3–5 tygodni', now)!)).toBe('18 stycznia – 1 lutego')
    expect(formatWindow(readyWindow('1-2 tygodnie', now)!)).toBe('4–11 stycznia')
    // Dni robocze omijają weekend: od poniedziałku trzy dni to czwartek, a pięć — kolejny poniedziałek.
    expect(formatWindow(readyWindow('Wysyłka w 3–5 dni roboczych', now)!)).toBe('31 grudnia – 4 stycznia')
  })

  it('milczy, gdy z tekstu nie wynika termin', () => {
    expect(readyWindow('Zapytaj o termin', now)).toBeNull()
    expect(readyWindow('', now)).toBeNull()
    expect(readyWindow(null, now)).toBeNull()
  })
})

const category = (id: number, slug: string, rooms: Category['rooms'] = ['salon']) => ({ id, slug, title: slug, rooms }) as unknown as Category
const product = (id: number, extra: Partial<Product> = {}) =>
  ({
    id,
    title: `Produkt ${id}`,
    slug: `produkt-${id}`,
    price: 1000,
    availability: 'made_to_order',
    dimensions: { width: 200, depth: 90 },
    variants: [{ id: `v${id}`, name: '2225', available: true, images: [] }],
    ...extra,
  }) as unknown as Product

describe('filtry listy', () => {
  const list = [
    product(1, { price: 2990, dimensions: { width: 220 }, specs: [{ label: 'Funkcja spania', value: 'tak, wysuwana' }] }),
    product(2, { price: 2490, dimensions: { width: 190 }, specs: [{ label: 'Funkcja spania', value: 'nie' }] }),
    product(3, { price: 4790, salePrice: 4390, dimensions: { width: 275 }, specs: [{ label: 'Pojemnik na pościel', value: 'tak' }] }),
  ]

  it('czyta z adresu tylko znane wartości', () => {
    expect(parseListing({ filtr: 'promocje', cena: 'od-2500', szerokosc: 'cokolwiek', materac: ['160x200', 'x'] })).toEqual({
      filter: 'promocje',
      facets: { cena: 'od-2500', materac: '160x200' },
    })
  })

  it('łączy filtry i rozumie wartość „nie” w danych technicznych', () => {
    expect(applyListing(list, { filter: null, facets: { funkcja: 'spanie' } }).map((item) => item.id)).toEqual([1])
    expect(applyListing(list, { filter: null, facets: { cena: 'od-2500', szerokosc: 'od-250' } }).map((item) => item.id)).toEqual([3])
    expect(applyListing(list, { filter: 'promocje', facets: { funkcja: 'spanie' } })).toEqual([])
  })

  it('pokazuje tylko filtry, które coś zmieniają, i liczy opcje przy bieżącym wyborze', () => {
    const views = facetViews(list, { filter: null, facets: { cena: 'od-2500' } })
    expect(views.map((view) => view.param)).toEqual(['cena', 'szerokosc', 'funkcja'])
    expect(views.find((view) => view.param === 'funkcja')?.options).toEqual([
      { value: 'spanie', label: 'Funkcja spania', count: 1 },
      { value: 'pojemnik', label: 'Pojemnik', count: 1 },
    ])
    expect(views.find((view) => view.param === 'cena')?.options.map((option) => option.count)).toEqual([1, 2])
  })

  it('zapisuje wybór w adresie', () => {
    expect(listingHref('/sklep/sofy', { sort: 'cena-rosnaco', filter: 'promocje', facets: { cena: 'od-2500' } })).toBe(
      '/sklep/sofy?filtr=promocje&cena=od-2500&sortuj=cena-rosnaco',
    )
  })
})

describe('dobieranie do kompletu', () => {
  const sofas = category(1, 'sofy')
  const chairs = category(2, 'fotele')
  const poufs = category(3, 'pufy')
  const beds = category(4, 'lozka', ['sypialnia'])
  const sofa = product(1, { category: sofas })

  it('najpierw pokazuje produkty wskazane w panelu, w tej kolejności', () => {
    const all = [sofa, product(2, { category: chairs }), product(3, { category: poufs }), product(4, { category: beds })]
    expect(pickMatches({ ...sofa, matches: [4, 2] }, all).map((item) => item.id)).toEqual([4, 2])
  })

  it('bez wskazań dobiera po jednym meblu z innych kategorii do tego samego pokoju', () => {
    const all = [sofa, product(5, { category: sofas }), product(2, { category: chairs }), product(6, { category: chairs }), product(3, { category: poufs }), product(4, { category: beds })]
    expect(pickMatches(sofa, all).map((item) => item.id)).toEqual([2, 3])
  })

  it('materac dobiera tylko do łóżka w tym samym rozmiarze', () => {
    const bed = product(10, { category: beds, dimensions: { width: 174, depth: 220, sleepWidth: 160, sleepLength: 200 } })
    const mattresses = category(5, 'materace', ['sypialnia'])
    const small = product(11, { category: mattresses, dimensions: { width: 140, depth: 200, sleepWidth: 140, sleepLength: 200 } })
    const right = product(12, { category: mattresses, dimensions: { width: 160, depth: 200, sleepWidth: 160, sleepLength: 200 } })
    expect(isMattress(right)).toBe(true)
    expect(isMattress(bed)).toBe(false)
    expect(pickMatches(bed, [bed, small, right]).map((item) => item.id)).toEqual([12])
  })
})

describe('oferta startowa', () => {
  const slugs = new Set([...CATALOG.map((entry) => entry.slug), ...Object.keys(EXISTING_MATCHES)])

  it('nie ma powtórzonych ani nieistniejących produktów', () => {
    expect(new Set(CATALOG.map((entry) => entry.slug)).size).toBe(CATALOG.length)
    for (const [slug, matches] of [...CATALOG.map((entry) => [entry.slug, entry.matches] as const), ...Object.entries(EXISTING_MATCHES)]) {
      expect(matches.length, slug).toBeGreaterThan(1)
      expect(matches, slug).not.toContain(slug)
      for (const match of matches) expect(slugs.has(match), `${slug} → ${match}`).toBe(true)
    }
  })

  it('każda kategoria ma produkty, a każde pomieszczenie — kategorie', () => {
    for (const item of CATALOG_CATEGORIES.filter((entry) => entry.slug !== 'lozka')) {
      expect(CATALOG.some((entry) => entry.category === item.slug), item.slug).toBe(true)
    }
    expect(roomsWithCategories(CATALOG_CATEGORIES).map((room) => room.categories.length >= 3)).toEqual([true, true, false, true])
  })
})
