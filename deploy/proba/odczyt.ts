import { toast } from 'sonner'
import { z } from 'zod'

import { draw, toJpeg } from '@/components/projects/upload'
import type { Mark } from '@/lib/projects/marks'
import { instructions, question } from '@/lib/projects/prompt'
import { answerSchema, cleanAnswer, type Proposal } from '@/lib/projects/proposal'

/** Odczyt rysunku przez Claude na koncie osoby, która ogląda stronę. Polecenie i kontrola wyniku są te same co w panelu. */

type Sample = { json: (input: string, options: { images: Blob[]; cache: false }) => Promise<unknown>; limits: () => Promise<{ images?: { maxCount: number } }> }
type Page = { claude?: { use: (name: string) => Promise<unknown> } }

const PROBLEMS: Record<string, string> = {
  not_granted: 'Bez zgody na użycie Claude rysunku nie da się odczytać. Odśwież stronę, żeby zdecydować jeszcze raz.',
  rate_limited: 'Limit użycia Claude na Twoim koncie jest chwilowo wyczerpany. Spróbuj później.',
  session_expired: 'Zaloguj się ponownie w Claude i odśwież stronę.',
}

/** Duży rysunek po zmniejszeniu traci drobne cyfry, dlatego obok całości wysyłamy cztery powiększone ćwiartki. */
const QUARTERS = [[0, 0], [0.45, 0], [0, 0.45], [0.45, 0.45]] as const

export async function readImage(_model: unknown, canvas: HTMLCanvasElement, marks: Mark[]): Promise<Proposal> {
  const sample = (await (window as Page).claude?.use('sample')) as Sample | null | undefined
  const { images } = (await sample?.limits().catch(() => null)) ?? {}
  if (!sample || !images) {
    toast.error('Odczyt działa tylko po otwarciu tej strony na claude.ai albo w aplikacji Claude.')
    throw new Error('Brak dostępu do Claude')
  }
  const picture = await createImageBitmap(canvas)
  const split = images.maxCount >= 5 && Math.max(canvas.width, canvas.height) > 1300
  const list = [await toJpeg(draw(picture, picture, 3000))]
  if (split) for (const [x, y] of QUARTERS) list.push(await toJpeg(draw(picture, picture, 3000, { x, y, width: 0.55, height: 0.55 })))
  picture.close()
  const parts = split ? 'Pierwszy obraz to całość. Cztery kolejne to powiększone, zachodzące na siebie ćwiartki tego samego obrazu (lewa górna, prawa górna, lewa dolna, prawa dolna): czytaj z nich drobne liczby, ale każdy mebel wpisz raz.' : ''
  try {
    const answer = await sample.json(`${instructions}\n\n${question(marks)}\n${parts}\n\nOdpowiedz samym obiektem JSON zgodnym ze schematem:\n${JSON.stringify(z.toJSONSchema(answerSchema))}`, { images: list, cache: false })
    return cleanAnswer(answerSchema.parse(answer))
  } catch (error) {
    const problem = PROBLEMS[(error as { code?: string }).code ?? '']
    if (problem) toast.error(problem)
    throw error
  }
}
