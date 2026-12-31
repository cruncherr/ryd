import type { CollectionAfterReadHook } from 'payload'

import list from '@/lib/photoList.json'
import { ownPhotoUrl, photoLoader } from '@/lib/photos'
import type { Media } from '@/payload-types'

/**
 * Zdjęcia, które są częścią projektu, sklep podaje sam. Magazyn plików na hostingu ma miesięczne limity,
 * a po ich przekroczeniu przestaje oddawać zdjęcia, więc zostaje tylko dla plików wgranych w panelu.
 */
export const serveOwnPhotos: CollectionAfterReadHook<Media> = ({ doc }) => {
  const url = ownPhotoUrl(list, doc)
  if (!url) return doc
  const small = photoLoader({ src: url, width: 480 })
  if ('url' in doc) doc.url = url
  if (doc.thumbnailURL) doc.thumbnailURL = small
  if (doc.sizes?.thumbnail?.url) doc.sizes.thumbnail.url = small
  return doc
}
