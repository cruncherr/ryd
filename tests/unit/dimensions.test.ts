import { describe, expect, it } from 'vitest'

import { dimensionRows, isBed, keyDimensions } from '@/components/product/ProductDetails'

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
