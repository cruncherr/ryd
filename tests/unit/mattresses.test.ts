import { existsSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { configOptions, configSummary, configuredPrice, findSize, resolveConfig, versionLabel, versionName } from '@/lib/configurator'
import { listingHref, parsePage } from '@/lib/listing'
import { relatedProducts } from '@/lib/matching'
import { dimensionRows, furnitureKind, heightText, keyDimensions } from '@/lib/productInfo'
import type { Product } from '@/payload-types'
import { BED_MATTRESS, CATEGORY_META_TITLES, MATTRESS_MATCHES, MATTRESSES, mattressSizes } from '@/seed/mattresses'

const mattress = (data: Partial<Product> = {}): Product =>
  ({
    id: 1,
    title: 'Materac',
    slug: 'materac',
    price: 1000,
    category: { id: 5, slug: 'materace' },
    dimensions: { height: 22 },
    specs: [
      { label: 'Rodzaj', value: 'kieszeniowy' },
      { label: 'Twardość', value: 'H3 (średnio twarda) z jednej strony, H4 (twarda) z drugiej' },
    ],
    sizes: [
      { id: 'a', width: 90, length: 200, height: 22, priceDelta: 0, available: true },
      { id: 'b', width: 160, length: 200, height: 22, priceDelta: 400, available: true },
      { id: 'c', width: 90, length: 200, height: 28, priceDelta: 150, available: true },
      { id: 'd', width: 160, length: 200, height: 28, priceDelta: 600, available: true },
    ],
    variants: [
      { id: 'v1', name: 'Pokrowiec Premium Jersey', swatchColor: '#ffffff' },
      { id: 'v2', name: 'Pokrowiec Aloevera', swatchColor: '#ddeedd' },
    ],
    ...data,
  }) as Product

describe('materac z wysokością i pokrowcem', () => {
  const options = configOptions(mattress())

  it('cena zależy od rozmiaru i wysokości', () => {
    expect(configuredPrice(1000, resolveConfig(options, { mattress: '160x200x28' }))).toBe(1600)
    expect(resolveConfig(options, { mattress: '160x200x40' })).toBeNull()
    // Adres z listy zna tylko rozmiar — otwieramy najniższą, czyli najtańszą wersję.
    expect(findSize(options, '160x200')?.id).toBe('160x200x22')
  })

  it('zamówienie opisuje rozmiar, wysokość i pokrowiec', () => {
    const chosen = resolveConfig(options, { mattress: '160x200x28' })!
    expect(configSummary(chosen)[0]).toEqual({ label: 'Rozmiar', value: '160 × 200 cm, wysokość 28 cm' })
    expect(versionLabel('Pokrowiec Aloevera')).toMatchObject({ label: 'Pokrowiec' })
    expect(versionLabel('Grafitowy')).toMatchObject({ label: 'Kolor' })
    expect(versionName(chosen, mattress().variants, 'Pokrowiec Aloevera')).toBe('Pokrowiec Aloevera')
    expect(versionName(chosen, mattress().variants.slice(0, 1), 'Pokrowiec Premium Jersey')).toBe('')
  })

  it('przy cenie widać twardość, a wysokość wtedy, gdy jest jedna', () => {
    expect(heightText(mattress())).toMatch(/22 lub 28/)
    expect(keyDimensions(mattress())).toEqual([{ label: 'Twardość', value: 'H3 i H4' }])
    const single = mattress({ sizes: [{ id: 'a', width: 90, length: 200, priceDelta: 0, available: true }] })
    expect(keyDimensions(single)).toEqual([
      { label: 'Wysokość', value: '22 cm' },
      { label: 'Twardość', value: 'H3 i H4' },
    ])
    const sizes = dimensionRows(mattress().dimensions, furnitureKind(mattress()), mattress().sizes).find((row) => row.label === 'Rozmiary')
    expect(sizes?.value).toBe('90\u00a0×\u00a0200\u00a0cm, 160\u00a0×\u00a0200\u00a0cm')
  })

  it('„Zobacz także” zaczyna od podobnych: ten sam rodzaj, zbliżona cena', () => {
    const other = (id: number, kind: string, price: number) => mattress({ id, price, specs: [{ label: 'Rodzaj', value: kind }] })
    const all = [other(2, 'piankowy', 1000), other(3, 'kieszeniowy', 3000), other(4, 'kieszeniowy', 1100), other(5, 'kieszeniowy', 900), other(6, 'kieszeniowy', 500), other(7, 'lateksowy', 1001)]
    expect(relatedProducts(mattress(), [mattress(), ...all]).map((item) => item.id)).toEqual([4, 5, 6, 3])
  })
})

describe('lista po 24 produkty', () => {
  it('numer strony jest w adresie tylko od drugiej części', () => {
    expect(listingHref('/sklep/materace', { page: 1 })).toBe('/sklep/materace')
    expect(listingHref('/sklep/materace', { page: 3 })).toBe('/sklep/materace?strona=3')
    expect([parsePage('3'), parsePage('0'), parsePage('-2'), parsePage('1.5'), parsePage('x'), parsePage(undefined), parsePage(['2', '9'])]).toEqual([3, 1, 1, 1, 1, 1, 2])
  })
})

describe('dane materacy', () => {
  it('każdy model ma komplet: warstwy, rozmiary, twardość lub przeznaczenie, opis i zdjęcia', () => {
    expect(new Set(MATTRESSES.map((item) => item.slug)).size).toBe(MATTRESSES.length)
    for (const item of MATTRESSES) {
      expect(item.price, item.slug).toBeGreaterThan(0)
      expect(item.fillings.length, item.slug).toBeGreaterThan(0)
      expect(item.fillings.every((row) => row.part && row.material), item.slug).toBe(true)
      expect(item.short.length, item.slug).toBeLessThanOrEqual(160)
      expect(item.features, item.slug).toHaveLength(3)
      for (const variant of item.variants) {
        expect(variant.images.length, item.slug).toBeGreaterThan(0)
        expect(variant.alt, item.slug).toHaveLength(variant.images.length)
        for (const file of variant.images) expect(existsSync(path.resolve('seed/media', `${file}.jpg`)), file).toBe(true)
      }
    }
  })

  it('najtańszy rozmiar kosztuje tyle, ile cena na liście, a rozmiary się nie powtarzają', () => {
    for (const item of MATTRESSES) {
      const sizes = mattressSizes(item)
      expect(Math.min(...sizes.map((size) => size.priceDelta ?? 0)), item.slug).toBe(0)
      expect(new Set(sizes.map((size) => [size.width, size.length, size.height].join('x'))).size, item.slug).toBe(sizes.length)
      expect(sizes.length, item.slug).toBeLessThanOrEqual(80)
    }
  })

  it('żaden rozmiar nie kosztuje mniej niż 1200 zł, a opisy nie wskazują obcej marki', () => {
    expect(MATTRESSES).toHaveLength(52)
    for (const item of MATTRESSES) {
      for (const size of mattressSizes(item)) expect(item.price + (size.priceDelta ?? 0), item.slug).toBeGreaterThanOrEqual(1200)
      expect(JSON.stringify(item), item.slug).not.toMatch(/\bfdm\b/i)
    }
  })

  it('polecane modele istnieją, a tytuły kategorii mieszczą się w Google', () => {
    const slugs = new Set(MATTRESSES.map((item) => item.slug))
    expect(slugs.has(BED_MATTRESS)).toBe(true)
    expect(MATTRESS_MATCHES.every((slug) => slug.startsWith('lozko-'))).toBe(true)
    const bed = MATTRESSES.find((item) => item.slug === BED_MATTRESS)!
    for (const width of [140, 160, 180]) expect(bed.sizes.some((size) => size[0] === width && size[1] === 200)).toBe(true)
    for (const title of Object.values(CATEGORY_META_TITLES)) expect(title.length).toBeLessThanOrEqual(50)
  })
})
