import { describe, expect, it } from 'vitest'

import { parseCartInput } from '@/lib/cart/input'
import {
  configKey,
  configLine,
  configSummary,
  configuredPrice,
  fabricSurcharge,
  isCustomMade,
  lowestConfiguredPrice,
  matchingVariantIndex,
  priceVaries,
  resolveConfig,
  toLineConfig,
  type ConfigOptions,
} from '@/lib/configurator'

const options: ConfigOptions = {
  fabrics: [
    {
      id: 1,
      name: 'Welur hydrofobowy',
      type: 'velvet',
      typeLabel: 'Welur',
      surchargePercent: 0,
      description: null,
      features: [],
      composition: null,
      martindale: null,
      supplier: null,
      weight: null,
      datasheetUrl: null,
      colors: [
        { id: 'granat', name: 'Granat', code: null, swatchColor: '#1A3F74', available: true, imageUrl: null, photoUrl: null },
        { id: 'roz', name: 'Pudrowy róż', code: '12', swatchColor: '#C8A19D', available: false, imageUrl: null, photoUrl: null },
      ],
    },
    {
      id: 2,
      name: 'Bouclé',
      type: 'boucle',
      typeLabel: 'Bouclé',
      surchargePercent: 12,
      description: null,
      features: [],
      composition: null,
      martindale: null,
      supplier: null,
      weight: null,
      datasheetUrl: null,
      colors: [{ id: 'mleczny', name: 'Mleczny', code: null, swatchColor: '#EAE3D6', available: true, imageUrl: null, photoUrl: null }],
    },
  ],
  legs: [
    { id: 'czarne', name: 'Czarny metal', swatchColor: '#1E1E1E', priceDelta: 0 },
    { id: 'dab', name: 'Dąb naturalny', swatchColor: '#B88A58', priceDelta: 190 },
  ],
  sideChoice: true,
  defaultSide: 'right',
}

describe('konfigurator: wybór klienta', () => {
  it('uzupełnia brakujące pola wartościami domyślnymi', () => {
    const resolved = resolveConfig(options, {})
    expect(resolved?.fabric?.id).toBe(1)
    expect(resolved?.color?.id).toBe('granat')
    expect(resolved?.legs?.id).toBe('czarne')
    expect(resolved?.side).toBe('right')
  })

  it('odrzuca wybór czegoś, czego nie ma albo jest niedostępne', () => {
    expect(resolveConfig(options, { fabric: 99 })).toBeNull()
    expect(resolveConfig(options, { fabric: 1, color: 'roz' })).toBeNull()
    expect(resolveConfig(options, { fabric: 1, color: 'mleczny' })).toBeNull()
    expect(resolveConfig(options, { legs: 'zlote' })).toBeNull()
  })

  it('ma stały zapis — ta sama konfiguracja to ta sama pozycja koszyka', () => {
    const a = toLineConfig(resolveConfig(options, { side: 'left' })!)
    const b = toLineConfig(resolveConfig(options, { side: 'left', fabric: 1, color: 'granat', legs: 'czarne' })!)
    expect(configKey(a)).toBe(configKey(b))
    expect(configKey(a)).not.toBe(configKey(toLineConfig(resolveConfig(options, {})!)))
  })
})

describe('konfigurator: cena', () => {
  it('dolicza procent za tkaninę i nóżki', () => {
    const base = 3690
    expect(configuredPrice(base, resolveConfig(options, {}))).toBe(3690)
    // 12% od 3690 = 442,80 → 440 zł (pełne 10 zł); + 190 zł za nóżki
    expect(configuredPrice(base, resolveConfig(options, { fabric: 2, legs: 'dab' }))).toBe(3690 + 440 + 190)
  })

  it('zaokrągla dopłatę za tkaninę do pełnych złotych', () => {
    expect(fabricSurcharge(3333, 12)).toBe(400)
    expect(fabricSurcharge(3690, 0)).toBe(0)
  })

  it('podaje najniższą możliwą cenę do napisu „od”', () => {
    expect(lowestConfiguredPrice(3690, options)).toBe(3690)
    expect(lowestConfiguredPrice(3690, { ...options, fabrics: [options.fabrics[1]!] })).toBe(4130)
    expect(priceVaries(options)).toBe(true)
    expect(priceVaries({ ...options, fabrics: [options.fabrics[0]!], legs: [options.legs[0]!] })).toBe(false)
  })

  it('opisuje konfigurację słowami do koszyka i zamówienia', () => {
    const resolved = resolveConfig(options, { fabric: 2, legs: 'dab', side: 'left' })
    expect(configSummary(resolved)).toEqual([
      { label: 'Tkanina', value: 'Bouclé (bouclé)' },
      { label: 'Kolor', value: 'Mleczny' },
      { label: 'Nóżki', value: 'Dąb naturalny' },
      { label: 'Szezlong', value: 'po lewej stronie' },
    ])
    expect(configLine(resolved)).toBe('Bouclé, Mleczny · nóżki: dąb naturalny · szezlong po lewej')
  })
})

describe('konfigurator: kolor ze zdjęć spoza próbnika', () => {
  const withPhoto: ConfigOptions = { ...options, legs: [], photoColor: true }

  it('jest wersją standardową, w cenie i z prawem do zwrotu', () => {
    const resolved = resolveConfig(withPhoto, { side: 'left' })!
    expect(resolved.fabric).toBeNull()
    expect(toLineConfig(resolved)).toEqual({ side: 'left' })
    expect(configuredPrice(4000, resolved)).toBe(4000)
    expect(isCustomMade(resolved, [{ fabricLinkId: null, name: 'Musztardowy' }])).toBe(false)
    expect(configLine(resolved, 'Musztardowy')).toBe('Musztardowy · szezlong po lewej')
    expect(configSummary(resolved, 'Musztardowy')[0]).toEqual({ label: 'Kolor', value: 'Musztardowy (jak na zdjęciach)' })
  })

  it('nie blokuje wyboru tkaniny z próbnika', () => {
    const resolved = resolveConfig(withPhoto, { fabric: 2 })
    expect(resolved?.fabric?.id).toBe(2)
    expect(isCustomMade(resolved, [{ fabricLinkId: null, name: 'Musztardowy' }])).toBe(true)
    expect(configLine(resolved, 'Musztardowy')).toContain('Bouclé')
    // Najniższa cena to kolor ze zdjęć, nawet gdy każda tkanina ma dopłatę.
    expect(lowestConfiguredPrice(4000, { ...withPhoto, fabrics: [options.fabrics[1]!] })).toBe(4000)
    expect(priceVaries({ ...withPhoto, fabrics: [options.fabrics[1]!] })).toBe(true)
  })
})

describe('konfigurator: zdjęcia i koszyk', () => {
  it('znajduje zdjęcia w wybranym kolorze po tkaninie i nazwie koloru', () => {
    const variants = [
      { fabricLinkId: null, name: 'Granat' },
      { fabricLinkId: 1, name: ' granat ' },
    ]
    expect(matchingVariantIndex(variants, 1, 'Granat')).toBe(1)
    expect(matchingVariantIndex(variants, 2, 'Granat')).toBe(-1)
    expect(matchingVariantIndex(variants, null, 'Granat')).toBe(-1)
  })

  it('kolor ze zdjęć to wersja standardowa, każdy inny — szycie na zamówienie', () => {
    const variants = [{ fabricLinkId: 1, name: 'Granat' }]
    expect(isCustomMade(resolveConfig(options, { fabric: 1, color: 'granat', side: 'left' }), variants)).toBe(false)
    expect(isCustomMade(resolveConfig(options, { fabric: 2, color: 'mleczny' }), variants)).toBe(true)
    // Produkt bez próbnika ma tylko kolory ze zdjęć.
    expect(isCustomMade(resolveConfig({ ...options, fabrics: [] }, {}), variants)).toBe(false)
  })

  it('przyjmuje konfigurację w koszyku i rozróżnia pozycje z innym wyborem', () => {
    const lines = parseCartInput([
      { productId: 2, variantId: 'v', quantity: 1, config: { fabric: 1, color: 'granat' } },
      // Pole ze starego koszyka (sprzed stałych wymiarów) jest pomijane.
      { productId: 2, variantId: 'v', quantity: 2, config: { size: 's3', fabric: 1, color: 'granat' } },
      { productId: 2, variantId: 'v', quantity: 1, config: { fabric: 2, color: 'mleczny' } },
    ])
    expect(lines).toHaveLength(2)
    expect(lines[0]?.quantity).toBe(3)
  })

  it('odrzuca konfigurację w złym formacie', () => {
    expect(parseCartInput([{ productId: 2, variantId: 'v', quantity: 1, config: { side: 'gora' } }])).toEqual([])
    expect(parseCartInput([{ productId: 2, variantId: 'v', quantity: 1, config: { fabric: 'welur' } }])).toEqual([])
  })
})
