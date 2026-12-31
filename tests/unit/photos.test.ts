import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import list from '@/lib/photoList.json'
import { isOwnPhoto, ownPhotoUrl, photoLoader } from '@/lib/photos'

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
})
