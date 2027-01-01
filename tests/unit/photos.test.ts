import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import list from '@/lib/photoList.json'
import { isOwnPhoto, isStudioPhoto, ownPhotoUrl, photoLoader } from '@/lib/photos'
import { SEED_VERSION } from '@/seed/data'
import { STUDIO } from '@/seed/studio'

const MEDIA = path.resolve(process.cwd(), 'seed', 'media')

describe('zdjęcia podawane przez sklep', () => {
  it('lista zgadza się z plikami w projekcie', () => {
    const files = fs.readdirSync(MEDIA, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.jpg'))
    expect(files).toHaveLength(Object.keys(list).length)
    for (const file of files) {
      const entry = (list as unknown as Record<string, number[]>)[path.basename(file)]
      expect(entry?.[1], file).toBe(fs.statSync(path.join(MEDIA, file)).size)
    }
  })

  it('zdjęcie podmienione w panelu zostaje w magazynie', () => {
    const photos = { 'sofa.jpg': [1600, 5000] }
    expect(ownPhotoUrl(photos, { filename: 'sofa.jpg', filesize: 5000 })).toBe('/zdjecia/1600/sofa.jpg')
    expect(ownPhotoUrl(photos, { filename: 'sofa.jpg', filesize: 5001 })).toBeNull()
    expect(ownPhotoUrl(photos, { filename: 'inna.jpg', filesize: 5000 })).toBeNull()
    expect(ownPhotoUrl(photos, {})).toBeNull()
  })

  it('dobiera najmniejszy wystarczający plik i nigdy nie powiększa', () => {
    const src = '/zdjecia/1000/sofa.jpg'
    expect(photoLoader({ src, width: 96 })).toBe('/zdjecia/256/sofa.webp')
    expect(photoLoader({ src, width: 640 })).toBe('/zdjecia/828/sofa.webp')
    expect(photoLoader({ src, width: 1080 })).toBe('/zdjecia/1000/sofa.webp')
    expect(photoLoader({ src: '/zdjecia/240/probka.jpg', width: 256 })).toBe('/zdjecia/240/probka.webp')
    expect(photoLoader({ src: '/zdjecia/480/sofa.webp', width: 640 })).toBe('/zdjecia/480/sofa.webp')
  })

  it('plików z magazynu nie rusza', () => {
    expect(isOwnPhoto('https://x.public.blob.vercel-storage.com/sofa.jpg')).toBe(false)
    expect(isOwnPhoto('/api/media/file/sofa.jpg')).toBe(false)
    expect(isOwnPhoto('/zdjecia/1600/sofa.jpg')).toBe(true)
  })

  it('odróżnia wizualizacje od fotografii', () => {
    expect(isStudioPhoto('/zdjecia/1600/altezza-2-studio-skosl.jpg')).toBe(true)
    expect(isStudioPhoto('/zdjecia/1600/plasa-studio-kobalt-spanie.jpg')).toBe(true)
    expect(isStudioPhoto('/zdjecia/1600/altezza-2-01.jpg')).toBe(false)
    expect(isStudioPhoto('/zdjecia/1600/monza-xl-plansza.jpg')).toBe(false)
    expect(isStudioPhoto('https://przyklad.pl/sofa-studio-skos.jpg')).toBe(false)
    // Każdy plik z wizualizacją w projekcie należy do któregoś modelu.
    const files = Object.keys(list).filter((name) => isStudioPhoto(`/zdjecia/1600/${name}`)).sort()
    const planned = Object.entries(STUDIO).flatMap(([stem, { shots, colors = {} }]) => [...shots.map((shot) => `${stem}-studio-${shot}.jpg`), ...Object.values(colors).flatMap(([color, more]) => more.map((shot) => `${stem}-studio-${color}-${shot}.jpg`))])
    expect(files.filter((name) => !planned.includes(name))).toEqual([])
    // Meble z tymi zdjęciami wchodzą do sklepu w aktualizacji 11 i wtedy komplet musi już być na miejscu.
    if (SEED_VERSION >= 11) expect(files).toEqual(planned.sort())
  })
})
