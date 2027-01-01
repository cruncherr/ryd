import { describe, expect, it } from 'vitest'

import { dimensionRows, drawingSize, estimatedRows, fillingRows, hasFrontView, isBed, keyDimensions, missingForSale } from '@/lib/productInfo'

const bed = { width: 174, depth: 220, height: 115, sleepWidth: 160, sleepLength: 200 }
const sofa = { width: 214, depth: 96, height: 88, sleepWidth: 155, sleepLength: 195 }
const corner = { width: 300, depth: 220, height: 88, sleepWidth: 155, sleepLength: 210 }

describe('wymiary produktu', () => {
  it('rozpoznaje łóżko po wymiarach ramy i materaca', () => {
    expect(isBed({ dimensions: bed })).toBe(true)
    expect(isBed({ dimensions: sofa })).toBe(false)
    // Głęboki narożnik nie jest łóżkiem, nawet gdy właściciel nie poda wymiarów szezlonga.
    expect(isBed({ dimensions: corner })).toBe(false)
    expect(isBed({ dimensions: {} })).toBe(false)
  })

  it('przy cenie podaje gabaryty i rozmiar materaca', () => {
    expect(keyDimensions({ dimensions: bed })).toEqual([
      { label: 'Szer. × dł. × wys.', value: '174 × 220 × 115 cm' },
      { label: 'Materac', value: '160 × 200 cm' },
    ])
    expect(keyDimensions({ dimensions: sofa })[1]).toEqual({ label: 'Miejsce do spania', value: '155 × 195 cm' })
    expect(keyDimensions({ dimensions: { width: 200 } })).toEqual([])
  })

  it('w opisie łóżka mówi o długości i materacu, a nie o głębokości', () => {
    const labels = dimensionRows(bed, 'bed').map((row) => row.label)
    expect(labels).toEqual(['Szerokość', 'Długość', 'Wysokość zagłówka', 'Rozmiar materaca'])
  })

  it('materac nie jest ani łóżkiem, ani sofą z miejscem do spania', () => {
    const mattress = { width: 160, depth: 200, height: 22, sleepWidth: 160, sleepLength: 200 }
    expect(isBed({ dimensions: mattress })).toBe(false)
    expect(keyDimensions({ dimensions: mattress })).toEqual([{ label: 'Szer. × dł. × wys.', value: '160 × 200 × 22 cm' }])
    expect(dimensionRows(mattress, 'mattress').map((row) => row.label)).toEqual(['Szerokość', 'Długość', 'Wysokość'])
  })
})

describe('wymiary elementów i wypełnienie', () => {
  const auris = { width: 280, depth: 200, height: 100, seatHeight: 45, armWidth: 25, armHeight: 65, legHeight: 12, chaiseWidth: 105, approximate: true }

  it('wymiary całego mebla są dokładne, a elementów — orientacyjne', () => {
    const rows = Object.fromEntries(dimensionRows(auris).map((row) => [row.label, row.value]))
    expect(rows['Szerokość']).toBe('280 cm')
    expect(rows['Wysokość nóżek']).toBe('ok. 12 cm')
    expect(rows['Szerokość szezlonga']).toBe('ok. 105 cm')
    expect(dimensionRows({ ...auris, approximate: false }).at(-1)?.value).toBe('12 cm')
  })

  it('niezmierzony mebel ma „ok.” przy każdym wymiarze, a materac w łóżku pozostaje pewny', () => {
    const sofaBed = { dimensions: { ...sofa, estimated: true } }
    expect(keyDimensions(sofaBed).map((row) => row.value)).toEqual(['ok. 214 × 96 × 88 cm', 'ok. 155 × 195 cm'])
    expect(keyDimensions({ dimensions: { ...bed, estimated: true } }).map((row) => row.value)).toEqual(['ok. 174 × 220 × 115 cm', '160 × 200 cm'])
    expect(dimensionRows(sofaBed.dimensions).every((row) => row.value.startsWith('ok. '))).toBe(true)
    expect(dimensionRows({ ...bed, estimated: true }, 'bed').find((row) => row.label === 'Rozmiar materaca')?.value).not.toContain('ok.')
    // Klient potwierdza zakup z tą informacją, więc musi ona trafić także do zamówienia.
    expect(estimatedRows(sofaBed)).toEqual([{ label: 'Wymiary', value: 'ok. 214 × 96 × 88 cm, do potwierdzenia przed realizacją' }])
    expect(estimatedRows({ dimensions: sofa })).toEqual([])
  })

  it('widok z przodu rysuje tylko wtedy, gdy zna wysokości elementów', () => {
    const category = { slug: 'narozniki' } as never
    expect(hasFrontView(drawingSize({ dimensions: auris, category })!)).toBe(true)
    expect(hasFrontView(drawingSize({ dimensions: { width: 280, depth: 200, height: 100 }, category })!)).toBe(false)
    expect(drawingSize({ dimensions: { width: 45, depth: 50 }, category: { slug: 'krzesla' } as never })).toBeNull()
  })

  it('tabela wypełnienia pomija puste wiersze i nie zmyśla gęstości', () => {
    expect(
      fillingRows({
        fillings: [
          { part: 'Siedzisko', material: 'pianka HR', density: 35 },
          { part: 'Oparcie', material: 'pianka T25' },
          { part: ' ', material: 'pianka' },
        ],
      }),
    ).toEqual([
      { part: 'Siedzisko', material: 'pianka HR', density: '35 kg/m³' },
      { part: 'Oparcie', material: 'pianka T25', density: null },
    ])
    expect(fillingRows({})).toEqual([])
  })

  it('mówi, czego brakuje szkicowi do sprzedaży', () => {
    expect(missingForSale({ price: 4800, dimensions: {}, variants: [] })).toEqual(['wymiary', 'zdjęcia'])
    expect(missingForSale({ price: 4800, dimensions: auris, variants: [{ name: 'x', swatchColor: '#000000', images: [1] }] })).toEqual([])
  })
})
