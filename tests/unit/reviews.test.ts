import { describe, expect, it } from 'vitest'

import { reviewNotificationEmail, reviewRequestEmail } from '@/lib/email/templates'
import { sortProducts } from '@/lib/listing'
import { canReview, defaultAuthorName, EMPTY_SUMMARY, formatAverage, mergeSummaries, reviewsLabel, summarize } from '@/lib/reviews'
import { productJsonLd } from '@/lib/seo'
import { validateReview } from '@/lib/validation'
import type { Product, Setting } from '@/payload-types'

import { makeOrder } from './fixtures'

describe('podsumowanie ocen', () => {
  it('liczy średnią z jednym miejscem po przecinku i rozkład gwiazdek', () => {
    expect(summarize([5, 4, 5])).toEqual({ count: 3, average: 4.7, distribution: [0, 0, 0, 1, 2] })
    expect(summarize([])).toEqual(EMPTY_SUMMARY)
  })

  it('pomija wartości spoza skali i nie zmienia wspólnego pustego podsumowania', () => {
    expect(summarize([5, 0, 6, 3.5]).count).toBe(1)
    summarize([5])
    expect(EMPTY_SUMMARY.distribution).toEqual([0, 0, 0, 0, 0])
  })

  it('średnia sklepu jest liczona z pojedynczych ocen, a nie ze średnich produktów', () => {
    // (5+5+5+1)/4 = 4,0; średnia ze średnich dałaby 3,0.
    expect(mergeSummaries([summarize([5, 5, 5]), summarize([1])])).toMatchObject({ count: 4, average: 4 })
    expect(mergeSummaries([])).toEqual(EMPTY_SUMMARY)
  })

  it('odmienia liczbę opinii i zapisuje średnią z przecinkiem', () => {
    expect([1, 2, 5, 12, 22, 25].map(reviewsLabel)).toEqual(['1 opinia', '2 opinie', '5 opinii', '12 opinii', '22 opinie', '25 opinii'])
    expect(formatAverage(4)).toBe('4,0')
  })
})

describe('kto i co może napisać', () => {
  it('opinię wystawia się dopiero po wysyłce', () => {
    expect(['new', 'confirmed', 'in_production', 'cancelled'].some((status) => canReview({ status }))).toBe(false)
    expect(['shipped', 'completed'].every((status) => canReview({ status }))).toBe(true)
  })

  it('podpis domyślny nie zdradza pełnego nazwiska', () => {
    expect(defaultAuthorName('Anna', 'świerk')).toBe('Anna Ś.')
    expect(defaultAuthorName('', '')).toBe('Klient sklepu')
  })

  it('wymaga oceny 1–5, kilku zdań i podpisu', () => {
    expect(Object.keys(validateReview({}).errors).sort()).toEqual(['authorName', 'body', 'rating'])
    expect(validateReview({ rating: 6, body: 'x'.repeat(30), authorName: 'Anna' }).errors.rating).toBeDefined()
    expect(validateReview({ rating: 1, body: 'Siedzisko jest dla mnie za miękkie.', authorName: 'Anna T.' }).errors).toEqual({})
  })
})

describe('opinie na liście i w danych dla wyszukiwarek', () => {
  const make = (id: number, title: string) => ({ id, title, slug: title, price: 1000, availability: 'made_to_order', variants: [] }) as unknown as Product

  it('sortuje od najlepiej ocenianych; produkty bez opinii są na końcu', () => {
    const ratings = new Map([
      [2, summarize([5])],
      [3, summarize([5, 5])],
      [4, summarize([3])],
    ])
    const sorted = sortProducts([make(1, 'bez'), make(4, 'trzy'), make(2, 'jedna'), make(3, 'dwie')], 'ocena', ratings)
    expect(sorted.map((product) => product.title)).toEqual(['dwie', 'jedna', 'trzy', 'bez'])
  })

  it('podaje ocenę tylko wtedy, gdy są prawdziwe opinie', () => {
    const settings = { storeName: 'VELURO' } as Setting
    expect(productJsonLd(make(1, 'Bergen'), settings, [], EMPTY_SUMMARY, [])).not.toHaveProperty('aggregateRating')
    expect(productJsonLd(make(1, 'Bergen'), settings, [], summarize([5, 4]), [])).toMatchObject({
      aggregateRating: { ratingValue: 4.5, reviewCount: 2 },
    })
  })
})

describe('e-maile o opiniach', () => {
  const context = { settings: { storeName: 'VELURO' } as Setting, siteUrl: 'https://sklep.pl' }

  it('prośba o opinię prowadzi prosto do formularza na stronie zamówienia', () => {
    const order = makeOrder({ accessToken: 'tajny-klucz' })
    const email = reviewRequestEmail(order, context)
    expect(email.html).toContain('https://sklep.pl/zamowienie/potwierdzenie/tajny-klucz#opinie')
    expect(email.text).toContain('tajny-klucz#opinie')
    expect(email.text).toContain(order.items[0]?.title)
  })

  it('powiadomienie dla sklepu pokazuje ocenę i nie wykonuje kodu wpisanego w opinii', () => {
    const email = reviewNotificationEmail({ id: 7, rating: 2, body: '<script>alert(1)</script> za twarda', authorName: '<b>Jan</b>' }, 'Sofa Bergen', context)
    expect(email.subject).toBe('Nowa opinia do sprawdzenia: ★★☆☆☆ Sofa Bergen')
    expect(email.html).toContain('/admin/collections/reviews/7')
    expect(email.html).not.toContain('<script>')
    expect(email.html).not.toContain('<b>Jan</b>')
  })
})
