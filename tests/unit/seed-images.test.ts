import { existsSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { isStudioPhoto } from '@/lib/photos'
import { CATALOG, ROOM_IMAGES } from '@/seed/catalog'
import { FURNITURE, isComplete, REPLACED_SAMPLES } from '@/seed/furniture'
import { SEED_VERSION } from '@/seed/data'
import { LUNA_COLOR, OWN_MODELS } from '@/seed/ownModels'

/** Brak zdjęcia zatrzymałby publikację sklepu w połowie wgrywania produktów. */
describe('zdjęcia oferty startowej', () => {
  const files = JSON.stringify([CATALOG, ROOM_IMAGES, FURNITURE, OWN_MODELS, LUNA_COLOR]).match(/"file":"[^"]+"/g) ?? []
  // Zdjęcia studyjne są potrzebne od aktualizacji 11, która wstawia je do sklepu.
  const names = [...new Set(files.map((entry) => entry.slice(8, -1)))].filter((name) => SEED_VERSION >= 11 || !isStudioPhoto(`/zdjecia/1600/${name}.jpg`))

  it('każdy produkt i każde pomieszczenie ma plik w seed/media', () => {
    expect(names.length).toBeGreaterThan(70)
    expect(names.filter((name) => !existsSync(path.join('seed', 'media', `${name}.jpg`)))).toEqual([])
  })
})

describe('prawdziwe meble', () => {
  it('do sprzedaży trafiają tylko modele z ceną, wymiarami i zdjęciem', () => {
    expect(FURNITURE.filter(isComplete).map((item) => item.slug)).toEqual(['naroznik-auris-max', 'naroznik-velaro-grand', 'naroznik-torino-max', 'naroznik-modena-lux'])
    expect(FURNITURE.flatMap((item) => item.matches ?? []).filter((slug) => REPLACED_SAMPLES.includes(slug))).toEqual([])
  })

  it('teksty mieszczą się w polach panelu', () => {
    for (const item of [...FURNITURE, ...OWN_MODELS]) {
      expect(item.shortDescription.length, item.slug).toBeLessThanOrEqual(240)
      for (const view of item.views ?? []) {
        expect(view.label.length).toBeLessThanOrEqual(28)
        expect(view.caption.length).toBeLessThanOrEqual(120)
        expect([item.photos, ...(item.colors ?? []).map((color) => color.photos)].flat().map((photo) => photo.file)).toContain(view.file)
      }
    }
  })

  it('modele z ankiety mają cenę, własną nazwę i miejsce na liście', () => {
    const all = [...FURNITURE, ...OWN_MODELS]
    expect(OWN_MODELS).toHaveLength(32)
    expect(new Set(all.map((item) => item.slug)).size).toBe(all.length)
    expect(new Set(all.map((item) => item.sortOrder)).size).toBe(all.length)
    for (const item of OWN_MODELS) {
      expect(item.price, item.slug).toBeGreaterThan(0)
      for (const feature of item.features) {
        expect(feature.title.length, feature.title).toBeLessThanOrEqual(60)
        expect(feature.text.length, feature.text).toBeLessThanOrEqual(240)
      }
    }
    expect(OWN_MODELS.filter(isComplete).map((item) => item.slug)).toEqual(['sofa-retro', 'naroznik-marco-xl'])
  })
})
