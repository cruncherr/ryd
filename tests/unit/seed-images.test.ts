import { existsSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { proposedMeasures, proposedSlugs } from '@/lib/office/proposedMeasures'
import { CATALOG, ROOM_IMAGES } from '@/seed/catalog'
import { FURNITURE, isComplete, REPLACED_SAMPLES } from '@/seed/furniture'
import { NEW_MODELS } from '@/seed/newModels'
import { isCloseUp, LUNA_COLOR, OWN_MODELS } from '@/seed/ownModels'
import { PARTNER_CHAIRS } from '@/seed/partnerChairs'

/** Brak zdjęcia zatrzymałby publikację sklepu w połowie wgrywania produktów. */
describe('zdjęcia oferty startowej', () => {
  const files = JSON.stringify([CATALOG, ROOM_IMAGES, FURNITURE, OWN_MODELS, NEW_MODELS, PARTNER_CHAIRS, LUNA_COLOR]).match(/"file":"[^"]+"/g) ?? []
  const names = [...new Set(files.map((entry) => entry.slice(8, -1)))]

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

  it('w galerii mebel jest zawsze cały, bez zbliżeń', () => {
    const shots = [...FURNITURE, ...OWN_MODELS, ...NEW_MODELS, ...PARTNER_CHAIRS].flatMap((item) => [...item.photos, ...(item.colors ?? []).flatMap((color) => color.photos)])
    expect([...shots, ...LUNA_COLOR.photos].filter(({ alt }) => isCloseUp(alt))).toEqual([])
    expect(isCloseUp('Sofa Perla, szary: zbliżenie nóżek')).toBe(true)
    expect(isCloseUp('Sofa Perla, szary: widok pod kątem')).toBe(false)
  })

  it('teksty mieszczą się w polach panelu', () => {
    for (const item of [...FURNITURE, ...OWN_MODELS, ...NEW_MODELS, ...PARTNER_CHAIRS]) {
      expect(item.shortDescription.length, item.slug).toBeLessThanOrEqual(240)
      for (const view of item.views ?? []) {
        expect(view.label.length).toBeLessThanOrEqual(28)
        expect(view.caption.length).toBeLessThanOrEqual(120)
        expect([item.photos, ...(item.colors ?? []).map((color) => color.photos)].flat().map((photo) => photo.file)).toContain(view.file)
      }
    }
  })

  it('modele z ankiety mają cenę, własną nazwę i miejsce na liście', () => {
    const all = [...FURNITURE, ...OWN_MODELS, ...NEW_MODELS, ...PARTNER_CHAIRS]
    expect(OWN_MODELS).toHaveLength(34)
    expect(NEW_MODELS).toHaveLength(66)
    expect(new Set(all.map((item) => item.slug)).size).toBe(all.length)
    expect(new Set(all.map((item) => item.sortOrder)).size).toBe(all.length)
    for (const item of [...OWN_MODELS, ...NEW_MODELS, ...PARTNER_CHAIRS]) {
      expect(item.price, item.slug).toBeGreaterThan(0)
      for (const feature of item.features) {
        expect(feature.title.length, feature.title).toBeLessThanOrEqual(60)
        expect(feature.text.length, feature.text).toBeLessThanOrEqual(240)
      }
    }
    expect(OWN_MODELS.filter(isComplete).map((item) => item.slug)).toEqual(['sofa-retro', 'naroznik-marco-xl', 'naroznik-luxor'])
    expect(NEW_MODELS.filter(isComplete).map((item) => item.slug)).toEqual(['naroznik-malaga', 'naroznik-marco-xl-320', 'naroznik-malaga-mini'])
  })

  it('każdy mebel bez wymiarów ma orientacyjne, a zmierzony ich nie potrzebuje', () => {
    const own = [...OWN_MODELS, ...NEW_MODELS, ...PARTNER_CHAIRS]
    expect(own.filter((item) => !isComplete(item) && !proposedMeasures(item.slug)).map((item) => item.slug)).toEqual([])
    const earlier = ['naroznik-monza-xl', 'naroznik-bergamo-xl', 'naroznik-lunaro']
    expect(proposedSlugs().filter((slug) => !earlier.includes(slug) && !own.some((item) => item.slug === slug && !isComplete(item)))).toEqual([])
  })

  it('krzesła kupowane od producenta mają jego dane, symbol modelu i czekają na wymiary', () => {
    expect(PARTNER_CHAIRS).toHaveLength(16)
    expect(new Set(PARTNER_CHAIRS.map((item) => item.supplierCode)).size).toBe(16)
    expect(PARTNER_CHAIRS.filter(isComplete)).toEqual([])
    for (const item of PARTNER_CHAIRS) {
      expect(item.maker?.address, item.slug).toMatch(/\d\d-\d{3}/)
      // Symbol producenta nie może trafić do tekstów widocznych dla klienta.
      expect(JSON.stringify([item.title, item.shortDescription, item.description, item.specs, item.features, item.photos])).not.toMatch(/KR-/)
    }
  })
})
