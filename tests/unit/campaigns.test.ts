import { describe, expect, it } from 'vitest'

import { campaignPrice, isRunning, planProduct, salePriceFor, type CampaignPlan, type CampaignProduct } from '@/lib/campaigns/plan'
import { CAMPAIGNS, warsawTime } from '@/seed/campaigns'

const campaign = (data: Partial<CampaignPlan> = {}): CampaignPlan => ({ id: 1, name: 'Sofy', startsAt: '2027-01-10T23:00:00.000Z', endsAt: '2027-01-24T23:00:00.000Z', percent: 10, categories: [5], active: true, ...data })
const product = (data: Partial<CampaignProduct> = {}): CampaignProduct => ({ id: 1, price: 3690, category: 5, campaign: null, priceHistory: [{ price: 3690, date: '2026-11-01T00:00:00.000Z' }], ...data })
const before = new Date('2027-01-08T10:00:00Z')

describe('kampanie według harmonogramu', () => {
  it('cena po obniżce kończy się dziewiątką, a drobne rzeczy mają pełne złote', () => {
    expect(salePriceFor(3690, 10)).toBe(3319)
    expect(salePriceFor(199, 12)).toBe(175)
  })

  it('wpisuje ceny kilka dni wcześniej, razem z terminem', () => {
    expect(planProduct(product(), [campaign()], before)).toEqual({ salePrice: 3319, saleStartsAt: campaign().startsAt, saleEndsAt: campaign().endsAt, campaign: 1 })
    expect(planProduct(product(), [campaign()], new Date('2027-01-02T10:00:00Z'))).toBeNull()
  })

  it('drugi przebieg niczego nie zmienia, a po końcu cena wraca do zwykłej', () => {
    const planned = { ...product(), ...planProduct(product(), [campaign()], before) }
    expect(planProduct(planned, [campaign()], before)).toBeNull()
    expect(planProduct(planned, [campaign()], new Date('2027-01-25T10:00:00Z'))).toEqual({ salePrice: null, saleStartsAt: null, saleEndsAt: null, campaign: null })
    expect(planProduct(planned, [campaign({ active: false })], before)).toMatchObject({ salePrice: null, campaign: null })
  })

  it('nie rusza innych kategorii ani promocji wpisanej ręcznie', () => {
    expect(planProduct(product({ category: 7 }), [campaign()], before)).toBeNull()
    expect(planProduct(product({ salePrice: 3500, saleEndsAt: null }), [campaign()], before)).toBeNull()
  })

  it('obniżka musi być prawdziwa: taniej niż najniższa cena z 30 dni', () => {
    const cheaper = product({ priceHistory: [{ price: 3200, date: '2026-12-20T00:00:00.000Z' }] })
    expect(campaignPrice(campaign(), cheaper, before)).toEqual({ skip: 'recent' })
  })

  it('trzyma się najniższej ceny materaca', () => {
    expect(campaignPrice(campaign({ minPrice: 1200 }), product({ price: 1290 }), before)).toEqual({ skip: 'min' })
  })

  it('trwa dokładnie od początku do końca', () => {
    expect(isRunning(campaign(), new Date('2027-01-10T22:59:59Z'))).toBe(false)
    expect(isRunning(campaign(), new Date('2027-01-10T23:00:00Z'))).toBe(true)
    expect(isRunning(campaign(), new Date('2027-01-24T23:00:00Z'))).toBe(false)
  })
})

describe('kalendarz promocji na 2027 rok', () => {
  it('północ w Warszawie liczy z czasem letnim i zimowym', () => {
    expect(warsawTime('2027-01-11', '00:00:00')).toBe('2027-01-10T23:00:00.000Z')
    expect(warsawTime('2027-07-01', '00:00:00')).toBe('2027-06-30T22:00:00.000Z')
  })

  it('w tej samej kategorii między promocjami mija ponad 30 dni', () => {
    const categories = new Set(CAMPAIGNS.flatMap((item) => (item.percent ? (item.categories ?? []) : [])))
    for (const category of categories) {
      const mine = CAMPAIGNS.filter((item) => item.percent && item.categories?.includes(category)).sort((a, b) => a.from.localeCompare(b.from))
      for (let index = 1; index < mine.length; index += 1) {
        const gap = (Date.parse(mine[index]!.from) - Date.parse(mine[index - 1]!.to)) / 86_400_000
        expect(gap, `${category}: ${mine[index]!.from}`).toBeGreaterThan(30)
      }
    }
  })

  it('każda kampania ma koniec po początku i własny klucz', () => {
    expect(new Set(CAMPAIGNS.map((item) => item.key)).size).toBe(CAMPAIGNS.length)
    for (const item of CAMPAIGNS) expect(item.to >= item.from, item.key).toBe(true)
  })
})
