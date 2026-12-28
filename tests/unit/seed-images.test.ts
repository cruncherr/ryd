import { existsSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { CATALOG, ROOM_IMAGES } from '@/seed/catalog'

/** Brak zdjęcia zatrzymałby publikację sklepu w połowie wgrywania produktów. */
describe('zdjęcia oferty startowej', () => {
  const files = JSON.stringify([CATALOG, ROOM_IMAGES]).match(/"file":"[^"]+"/g) ?? []
  const names = [...new Set(files.map((entry) => entry.slice(8, -1)))]

  it('każdy produkt i każde pomieszczenie ma plik w seed/media', () => {
    expect(names.length).toBeGreaterThan(70)
    expect(names.filter((name) => !existsSync(path.join('seed', 'media', `${name}.jpg`)))).toEqual([])
  })
})
