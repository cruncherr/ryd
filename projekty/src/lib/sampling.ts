import { capability } from './claude'
import { PlainError } from './storage'

/** Pytania do Claude idą z konta osoby, która ogląda stronę. */
type Options = { images?: Blob[]; modelTier: 'complex' | 'default'; cache: false }
type Sample = { json: (input: string, options: Options) => Promise<unknown>; limits: () => Promise<{ images?: { maxCount: number } }> }

const PROBLEMS: Record<string, string> = {
  not_granted: 'Bez zgody na użycie Claude AI nie zadziała. Odśwież stronę, żeby zdecydować jeszcze raz.',
  rate_limited: 'Limit użycia Claude na Twoim koncie jest chwilowo wyczerpany. Spróbuj później.',
  session_expired: 'Zaloguj się ponownie w Claude i odśwież stronę.',
}

export const sampling = (): Promise<Sample | null> => capability<Sample>('sample')
export const explain = (error: unknown): unknown => {
  const problem = PROBLEMS[(error as { code?: string } | null)?.code ?? '']
  return problem ? new PlainError(problem) : error
}
