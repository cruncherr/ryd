import { z } from 'zod'

import { draw, loadImage, toJpeg } from '@/components/upload'

import { capability } from './claude'
import { marksSvg, type Mark } from './marks'
import { instructions, question } from './prompt'
import { answerSchema, cleanAnswer, type Proposal } from './proposal'
import { PlainError } from './storage'

/** Odczyt rysunku przez Claude na koncie osoby, która ogląda stronę. Wynik to tylko propozycja do sprawdzenia. */

type Sample = { json: (input: string, options: { images: Blob[]; modelTier: 'complex'; cache: false }) => Promise<unknown>; limits: () => Promise<{ images?: { maxCount: number } }> }

const PROBLEMS: Record<string, string> = {
  not_granted: 'Bez zgody na użycie Claude rysunku nie da się odczytać. Odśwież stronę, żeby zdecydować jeszcze raz.',
  rate_limited: 'Limit użycia Claude na Twoim koncie jest chwilowo wyczerpany. Spróbuj później.',
  session_expired: 'Zaloguj się ponownie w Claude i odśwież stronę.',
}

/** Duży rysunek po zmniejszeniu traci drobne cyfry, dlatego obok całości wysyłamy cztery powiększone ćwiartki. */
const QUARTERS = [[0, 0], [0.45, 0], [0, 0.45], [0.45, 0.45]] as const

export async function readImage(url: string, size: { width: number; height: number }, marks: Mark[]): Promise<Proposal> {
  const sample = await capability<Sample>('sample')
  const { images } = (await sample?.limits().catch(() => null)) ?? {}
  if (!sample || !images) throw new PlainError('Odczyt działa tylko po otwarciu tej strony w Claude, na swoim koncie.')
  const picture = draw(await loadImage(url), size, 3600)
  if (marks.length) picture.getContext('2d')!.drawImage(await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(marksSvg(marks, size.width, size.height))}`), 0, 0, picture.width, picture.height)
  const split = images.maxCount >= 5 && Math.max(size.width, size.height) > 1300
  const list = [await toJpeg(picture)]
  if (split) for (const [x, y] of QUARTERS) list.push(await toJpeg(draw(picture, picture, 3000, { x, y, width: 0.55, height: 0.55 })))
  const parts = split ? 'Pierwszy obraz to całość. Cztery kolejne to powiększone, zachodzące na siebie ćwiartki tego samego obrazu (lewa górna, prawa górna, lewa dolna, prawa dolna): czytaj z nich drobne liczby, ale każdy mebel wpisz raz.' : ''
  try {
    const answer = await sample.json(`${instructions}\n\n${question(marks)}\n${parts}\n\nOdpowiedz samym obiektem JSON zgodnym ze schematem:\n${JSON.stringify(z.toJSONSchema(answerSchema))}`, { images: list, modelTier: 'complex', cache: false })
    return cleanAnswer(answerSchema.parse(answer))
  } catch (error) {
    const problem = PROBLEMS[(error as { code?: string }).code ?? '']
    throw problem ? new PlainError(problem) : error
  }
}
