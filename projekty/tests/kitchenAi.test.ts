import { afterEach, describe, expect, it, vi } from 'vitest'

import { defaultBrief } from '@/lib/brief'
import { defaultCatalog } from '@/lib/catalog'
import { makeKitchen } from '@/lib/kitchenAi'

const catalog = defaultCatalog()
const answers = (...list: unknown[]) => {
  const prompts: string[] = []
  const json = vi.fn(async (prompt: string) => {
    prompts.push(prompt)
    const next = list.shift()
    if (next instanceof Error) throw next
    return next
  })
  vi.stubGlobal('claude', { use: async () => ({ json, limits: async () => ({}) }) })
  return prompts
}
const make = (wish: string, correcting = false, data = {}) => makeKitchen({ brief: { ...defaultBrief(), ...data }, wish, catalog, correcting, onStep: () => undefined })
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('AI w kreatorze', () => {
  it('opis → założenia → kontrola → poprawka', async () => {
    const prompts = answers({ changes: { oven: 'slupek', lengthA: 4200 }, notes: ['Uwaga'] }, { ok: false, changes: { microwave: true }, missing: [] }, { ok: true, changes: {}, missing: ['Tego się nie da'] })
    const made = await make('Kuchnia 4,2 m z mikrofalą')
    expect(made.ai).toBe(true)
    expect(made.brief).toMatchObject({ oven: 'slupek', lengthA: 4200, microwave: true, text: 'Kuchnia 4,2 m z mikrofalą' })
    expect(made.notes).toEqual(['Uwaga', 'Tego się nie da'])
    expect(prompts).toHaveLength(3)
    expect(prompts[1]).toContain('Słupek z piekarnikiem 600')
  })
  it('kończy po dwóch sprawdzeniach, nawet gdy AI wciąż chce zmian', async () => {
    const prompts = answers({ changes: {} }, { ok: false, changes: { cargo: true } }, { ok: false, changes: { cargo: false } }, { ok: false, changes: { cargo: true } })
    await make('cokolwiek')
    expect(prompts).toHaveLength(3)
  })
  it('odrzuca zmianę, która nie daje żadnego układu', async () => {
    answers({ changes: {} }, { ok: false, changes: { layout: 'U', lengthA: 1200 } })
    const made = await make('mała kuchnia')
    expect(made.brief.layout).toBe('prosta')
    expect(made.planned.plans.length).toBeGreaterThan(0)
    expect(made.log.join()).toContain('odrzucił')
  })
  it('błędna odpowiedź albo brak AI nie blokuje projektu', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    answers('nie wiem')
    const broken = await make('bez zmywarki')
    expect(broken).toMatchObject({ ai: false, brief: { dishwasher: 0 } })
    vi.stubGlobal('claude', undefined)
    const offline = await make('lodówka wolnostojąca')
    expect(offline).toMatchObject({ ai: false, brief: { fridge: 'wolnostojaca' } })
    expect(offline.notes.join()).toContain('AI działa po otwarciu')
  })
  it('poprawka dopisuje się do wcześniejszego opisu', async () => {
    const prompts = answers({ changes: { uppers: 'klapy' } }, { ok: true })
    const made = await make('Dajcie klapy', true, { text: 'Jasna kuchnia' })
    expect(made.brief.text).toBe('Jasna kuchnia\nPoprawka: Dajcie klapy')
    expect(prompts[0]).toContain('prosi o poprawkę')
  })
})
