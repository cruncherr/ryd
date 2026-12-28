import { describe, expect, it } from 'vitest'

import { computeDiscount, extraItemPercentOf, normalizeCode, type DiscountCodeRule, type DiscountLine } from '@/lib/cart/discounts'

const line = (key: string, unitPrice: number, quantity = 1, extra: Partial<DiscountLine> = {}): DiscountLine => ({ key, unitPrice, quantity, ...extra })
const code = (rule: Partial<DiscountCodeRule> = {}): DiscountCodeRule => ({ code: 'LATO', kind: 'percent', value: 10, minSubtotal: 0, includeSale: false, ...rule })

describe('rabat na kolejne produkty', () => {
  it('najdroższa sztuka kosztuje normalnie, każda kolejna mniej', () => {
    const { discount } = computeDiscount([line('stol', 1890), line('krzeslo', 449, 4)], { extraItemPercent: 10 })
    expect(discount).toMatchObject({ source: 'extra-item', amount: 179.6, perLine: { krzeslo: 179.6 } })
  })

  it('jedna sztuka to jeszcze nie komplet, dwie takie same — już tak', () => {
    expect(computeDiscount([line('fotel', 990)], { extraItemPercent: 10 }).discount).toBeNull()
    expect(computeDiscount([line('fotel', 990, 2)], { extraItemPercent: 10 }).discount?.amount).toBe(99)
  })

  it('nie obniża drugi raz produktów w promocji ani niedostępnych', () => {
    expect(computeDiscount([line('sofa', 2990), line('pufa', 249, 1, { onSale: true })], { extraItemPercent: 10 }).discount).toBeNull()
    expect(computeDiscount([line('sofa', 2990), line('pufa', 249, 1, { unavailable: true })], { extraItemPercent: 10 }).discount).toBeNull()
    // Produkt w promocji liczy się jednak jako „pierwszy” — do niego klient dobiera resztę.
    expect(computeDiscount([line('sofa', 2990, 1, { onSale: true }), line('pufa', 249)], { extraItemPercent: 10 }).discount?.amount).toBe(24.9)
  })

  it('działa tylko po włączeniu w panelu i ma rozsądny limit', () => {
    expect(extraItemPercentOf({ discounts: { extraItemEnabled: false, extraItemPercent: 10 } })).toBe(0)
    expect(extraItemPercentOf({ discounts: { extraItemEnabled: true, extraItemPercent: 10 } })).toBe(10)
    expect(extraItemPercentOf({ discounts: { extraItemEnabled: true, extraItemPercent: 90 } })).toBe(50)
    expect(extraItemPercentOf({})).toBe(0)
  })
})

describe('kod rabatowy', () => {
  it('zapisuje kod zawsze tak samo', () => {
    expect(normalizeCode(' lato 10 ')).toBe('LATO10')
  })

  it('obniża o procent, ale nie rusza promocji', () => {
    const lines = [line('sofa', 2990, 1, { onSale: true }), line('fotel', 1190)]
    expect(computeDiscount(lines, { extraItemPercent: 0, code: code() })).toMatchObject({ code: 'applied', discount: { amount: 119, perLine: { fotel: 119 } } })
    expect(computeDiscount(lines, { extraItemPercent: 0, code: code({ includeSale: true }) }).discount?.amount).toBe(418)
  })

  it('kwotę dzieli na pozycje co do grosza i nie schodzi poniżej zera', () => {
    const { discount } = computeDiscount([line('a', 100), line('b', 100), line('c', 100)], { extraItemPercent: 0, code: code({ kind: 'amount', value: 100 }) })
    expect(discount?.amount).toBe(100)
    expect(Object.values(discount?.perLine ?? {}).reduce((sum, value) => sum + Math.round(value * 100), 0)).toBe(10000)
    expect(computeDiscount([line('a', 40)], { extraItemPercent: 0, code: code({ kind: 'amount', value: 100 }) }).discount?.amount).toBe(40)
  })

  it('tłumaczy, dlaczego nie zadziałał', () => {
    expect(computeDiscount([line('a', 400)], { extraItemPercent: 0, code: code({ minSubtotal: 500 }) })).toEqual({ discount: null, code: 'below-minimum' })
    expect(computeDiscount([line('a', 400, 1, { onSale: true })], { extraItemPercent: 0, code: code() })).toEqual({ discount: null, code: 'nothing-eligible' })
  })

  it('nie sumuje się z rabatem na kolejne produkty — wygrywa korzystniejszy', () => {
    const lines = [line('a', 1000), line('b', 1000)]
    expect(computeDiscount(lines, { extraItemPercent: 10, code: code() })).toMatchObject({ code: 'applied', discount: { source: 'code', amount: 200 } })
    expect(computeDiscount(lines, { extraItemPercent: 10, code: code({ value: 4 }) })).toMatchObject({ code: 'other-is-better', discount: { source: 'extra-item', amount: 100 } })
  })
})
