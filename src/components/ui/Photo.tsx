'use client'

import Image, { type ImageProps } from 'next/image'

import { isOwnPhoto, photoLoader } from '@/lib/photos'

/** `next/image`, które dla zdjęć z projektu bierze gotowe pliki, a tylko wgrane w panelu przelicza na hostingu. */
export function Photo(props: ImageProps) {
  return <Image {...props} alt={props.alt} loader={isOwnPhoto(props.src) ? photoLoader : undefined} />
}
