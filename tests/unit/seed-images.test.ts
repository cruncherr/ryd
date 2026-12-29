import { existsSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { CATALOG, ROOM_IMAGES } from '@/seed/catalog'
import { FURNITURE, isComplete, REPLACED_SAMPLES } from '@/seed/furniture'

/** Brak zdjęcia zatrzymałby publikację sklepu w połowie wgrywania produktów. */
describe('zdjęcia oferty startowej', () => {
  const files = JSON.stringify([CATALOG, ROOM_IMAGES, FURNITURE]).match(/"file":"[^"]+"/g) ?? []
  const names = [...new Set(files.map((entry) => entry.slice(8, -1)))]

  it('każdy produkt i każde pomieszczenie ma plik w seed/media', () => {
    expect(names.length).toBeGreaterThan(70)
    expect(names.filter((name) => !existsSync(path.join('seed', 'media', `${name}.jpg`)))).toEqual([])
  })
})

describe('prawdziwe meble', () => {
  it('do sprzedaży trafiają tylko modele z ceną, wymiarami i zdjęciem', () => {
    expect(FURNITURE.filter(isComplete).map((item) => item.slug)).toEqual(['naroznik-auris-max', 'naroznik-velaro-grand', 'naroznik-torino-max'])
    expect(FURNITURE.every((item) => !item.salePrice || item.salePrice < (item.price ?? 0))).toBe(true)
    expect(FURNITURE.flatMap((item) => item.matches ?? []).filter((slug) => REPLACED_SAMPLES.includes(slug))).toEqual([])
  })

  it('teksty mieszczą się w polach panelu', () => {
    for (const item of FURNITURE) {
      expect(item.shortDescription.length, item.slug).toBeLessThanOrEqual(240)
      for (const view of item.views ?? []) {
        expect(view.label.length).toBeLessThanOrEqual(28)
        expect(view.caption.length).toBeLessThanOrEqual(120)
        expect(item.photos.map((photo) => photo.file)).toContain(view.file)
      }
    }
  })
})
