import { MockLanguageModelV4 } from 'ai/test'
import sharp from 'sharp'
import { describe, expect, it, vi } from 'vitest'

import { defaultCatalog, emptyDesign } from '@/lib/projects/catalog'
import { marksSvg, parseMarks } from '@/lib/projects/marks'
import { applyProposal, cleanAnswer, type Answer } from '@/lib/projects/proposal'
import { readImage } from '@/lib/projects/reading'

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@payloadcms/next/routes', () => ({ REST_GET: () => () => new Response() }))
vi.mock('@/lib/production/session', () => ({ getOwner: async () => null }))

const cabinet = (data: Partial<Answer['cabinets'][number]> = {}): Answer['cabinets'][number] => ({ template: 'dolna-1d', name: '', wall: 'A', offset: null, width: null, height: null, depth: null, elevation: null, doors: null, drawers: null, shelves: null, sure: true, ...data })
const answer = (data: Partial<Answer> = {}): Answer => ({ copies: null, room: { width: 3000, depth: null, height: 2600, sure: true }, openings: [], cabinets: [], notes: [], ...data })
const ids = () => {
  let next = 0
  return () => `n${++next}`
}
const base = emptyDesign(defaultCatalog())

describe('propozycja z odczytu', () => {
  it('wartości niemożliwe znikają, a po zbyt długim elemencie zostaje uwaga', () => {
    const result = cleanAnswer(answer({ copies: 0, room: { width: 5, depth: Number.NaN, height: 2600.4, sure: true }, cabinets: [cabinet({ name: 'Listwa', width: 5035 })] }))
    expect(result.copies).toBeNull()
    expect(result.room).toMatchObject({ width: null, depth: null, height: 2600 })
    expect(result.cabinets[0]!.width).toBeNull()
    expect(result.notes.join()).toContain('5035 mm')
  })
  it('puste wymiary przyjmują wartość z biblioteki, a szafki bez położenia stają obok siebie', () => {
    const design = applyProposal(cleanAnswer(answer({ copies: 2, cabinets: [cabinet({ width: 710 }), cabinet()] })), base, true, ids())
    expect(design.copies).toBe(2)
    expect(design.room).toEqual({ width: 3000, depth: base.room.depth, height: 2600 })
    expect(design.cabinets.map(({ width, height, offset }) => [width, height, offset])).toEqual([[710, 720, 0], [450, 720, 710]])
  })
  it('dodanie do projektu nie usuwa wcześniejszych szafek, zastąpienie usuwa', () => {
    const first = applyProposal(cleanAnswer(answer({ cabinets: [cabinet()] })), base, true, ids())
    const next = cleanAnswer(answer({ cabinets: [cabinet({ name: 'Nowa' })] }))
    expect(applyProposal(next, first, false, () => 'x').cabinets).toHaveLength(2)
    expect(applyProposal(next, first, true, () => 'x').cabinets.map(({ name }) => name)).toEqual(['Nowa'])
  })
  it('okno bez wymiarów nie trafia do projektu', () => {
    const opening = { kind: 'window' as const, wall: 'A' as const, offset: null, elevation: null, width: null, height: null, sure: false }
    expect(applyProposal(cleanAnswer(answer({ openings: [opening] })), base, true, ids()).openings).toEqual([])
  })
})

describe('odczyt obrazu', () => {
  it('wysyła obraz i zaznaczone wymiary, a zwraca oczyszczoną propozycję', async () => {
    const model = new MockLanguageModelV4({
      doGenerate: {
        content: [{ type: 'text', text: JSON.stringify(answer({ cabinets: [cabinet({ width: 600 })] })) }],
        finishReason: { unified: 'stop', raw: undefined },
        usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } },
        warnings: [],
      },
    })
    const result = await readImage(model, new Uint8Array([1, 2, 3]), [{ id: 'm', x1: 0, y1: 0.5, x2: 1, y2: 0.5, length: 2450 }])
    expect(result.cabinets[0]!.width).toBe(600)
    const sent = JSON.stringify(model.doGenerateCalls[0]!.prompt)
    expect(sent).toContain('2450 mm')
    expect(sent).toContain('image/jpeg')
  })
})

describe('zdjęcia', () => {
  it('uszkodzony plik nie jest zdjęciem', async () => {
    const { normalizePhoto } = await import('@/lib/projects/photos')
    expect(await normalizePhoto(Buffer.from('to nie jest obraz'))).toBeNull()
  })
  it('zapisany obraz jest zmniejszony i nie ma metadanych z miejscem wykonania', async () => {
    const { normalizePhoto } = await import('@/lib/projects/photos')
    const source = await sharp({ create: { width: 4200, height: 2100, channels: 3, background: '#fff' } }).withExif({ IFD0: { Copyright: 'tajne' } }).jpeg().toBuffer()
    const meta = await sharp((await normalizePhoto(source))!).metadata()
    expect([meta.width, meta.height, meta.exif]).toEqual([3600, 1800, undefined])
  })
  it('zepsute oznaczenia wczytują się jako puste, a poprawne trafiają na rysunek', () => {
    expect(parseMarks([{ id: 'a', x1: 5 }])).toEqual([])
    expect(marksSvg([{ id: 'm', x1: 0, y1: 0, x2: 1, y2: 1, length: 900 }], 100, 100)).toContain('900')
  })
})
