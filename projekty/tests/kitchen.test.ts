import { describe, expect, it } from 'vitest'

import { defaultBrief, mergeBrief, readWords, type Brief } from '@/lib/brief'
import { defaultCatalog } from '@/lib/catalog'
import { planKitchen } from '@/lib/kitchen'
import { runs, worktops } from '@/lib/room'
import { designSchema } from '@/lib/types'

const catalog = defaultCatalog()
const brief = (data: Partial<Brief> = {}): Brief => ({ ...defaultBrief(), ...data })
const plan = (data: Partial<Brief> = {}) => planKitchen(brief(data), catalog)
const hard = (data: Partial<Brief>) => {
  const { plans } = plan(data)
  if (plans.length === 0) return ['brak układu']
  return plans.flatMap(({ problems }) => problems)
}

describe('automat kuchni', () => {
  it.each(['prosta', 'L-lewa', 'L-prawa', 'U', 'dwurzedowa'] as const)('każdy wymiar i zestaw sprzętów daje szafki bez kolizji, które da się wykonać: %s', (layout) => {
    const bad: string[] = []
    let count = 0
    for (const lengthA of [2400, 2735, 3000, 3417, 3600, 4210, 5400]) for (const [index, options] of ([
      {}, { fridge: 'brak', dishwasher: 450 }, { oven: 'slupek', microwave: true, uppers: 'klapy', height: 2400 }, { fridge: 'wolnostojaca', microwave: true, height: 2600, lower: 'szuflady' }, { uppers: 'brak', lower: 'drzwi', hob: 800, oven: 'brak' },
      { pantry: true, cargo: true, height: 2800, uppers: 'klapy' }, { uppers: 'otwarte', height: 2050 }, { island: 1200, islandWith: 'plyta' }, { island: 1500, islandWith: 'zlew', worktop: 940 }, { height: 1950, worktop: 860 },
    ] as Array<Partial<Brief>>).entries()) {
      count += 1
      const problems = hard({ layout, lengthA, lengthLeft: 1800 + index * 131, lengthRight: 2100 + index * 77, lengthBack: 2000 + index * 90, ...options })
      if (problems.length > 0) bad.push(`${layout} ${lengthA} ${JSON.stringify(options)}: ${[...new Set(problems)].slice(0, 3).join(' ')}`)
    }
    expect(bad).toEqual([])
    expect(count).toBe(70)
  })

  it('ciąg prosty wypełnia długość co do milimetra', () => {
    for (let lengthA = 2600; lengthA <= 5000; lengthA += 37) {
      const { design } = plan({ lengthA }).plans[0]!
      const [run, ...rest] = runs(design.cabinets.filter(({ elevation }) => elevation <= 100).map((cabinet) => ({ ...cabinet, gap: 0 })))
      expect(rest, `${lengthA}`).toEqual([])
      expect(run!.from).toBeLessThan(20)
      expect(run!.to - run!.from, `${lengthA}`).toBeGreaterThan(lengthA - 20)
      expect(run!.to).toBeLessThanOrEqual(lengthA)
    }
  })

  it('najwyższy punkt mebli zgadza się z podaną wysokością', () => {
    for (const height of [2000, 2220, 2400, 2650, 2900]) {
      const { design } = plan({ height, layout: 'L-prawa' }).plans[0]!
      expect(Math.max(...design.cabinets.map((cabinet) => cabinet.elevation + cabinet.height)), `${height}`).toBe(height)
    }
  })

  it('w typowej kuchni spełnia wszystkie zasady ergonomii', () => {
    for (const data of [{}, { layout: 'L-prawa' }, { layout: 'L-lewa', oven: 'slupek' }, { layout: 'U', lengthA: 3000 }] as Array<Partial<Brief>>) {
      const [best] = plan({ lengthA: 4000, ...data }).plans
      expect(best!.checks.filter(({ ok }) => !ok).map(({ text }) => text), JSON.stringify(data)).toEqual([])
    }
  })

  it('L w lewo i w prawo to lustrzane odbicia', () => {
    const widths = (layout: Brief['layout']) => plan({ layout }).plans[0]!.rows[0]!.items.filter((text) => !text.startsWith('górne'))
    expect(widths('L-lewa')).toEqual([...widths('L-prawa')].reverse())
  })

  it('zlew trafia pod okno, a szafki górne je omijają', () => {
    const { plans: [best] } = plan({ lengthA: 4200, window: { wall: 'A', from: 2000, width: 1200, sill: 1000, height: 1200 } })
    const sink = best!.design.cabinets.find(({ name }) => name.startsWith('Zlewozmywakowa'))!
    expect(sink.offset + sink.width / 2).toBeGreaterThan(2000)
    expect(sink.offset + sink.width / 2).toBeLessThan(3200)
    expect(best!.checks.filter(({ ok }) => !ok)).toEqual([])
  })

  it('wyspa zostawia przejście, a jej blat przykrywa panel z tyłu', () => {
    const { design } = plan({ lengthA: 4600, island: 1800 }).plans[0]!
    const top = worktops(design, catalog).find(({ wall }) => wall === 'C')!
    const back = design.cabinets.find(({ name }) => name === 'Panel tylny wyspy')!
    expect(top).toMatchObject({ gap: back.gap, length: 1800 })
    // Lico wyspy jest metr od blatu głównego ciągu.
    expect(design.room.depth - back.gap - 18 - 528).toBe(1600)
    const tight = plan({ layout: 'U', lengthA: 3000, lengthLeft: 2600, lengthRight: 2600, island: 1500 })
    expect(tight.notes.join()).toContain('Na wyspę nie ma miejsca')
    expect(tight.plans[0]!.design.kitchen?.island).toBe(1500)
  })

  it('gdy sprzęty się nie mieszczą, mówi o tym zamiast udawać', () => {
    const [best] = plan({ lengthA: 1800 }).plans
    expect(best!.checks.some(({ ok, text }) => !ok && text.includes('Nie zmieści się'))).toBe(true)
  })

  it('szanuje kolejność podaną przez klienta', () => {
    const rows = { A: [{ kind: 'plyta', width: null }, { kind: 'szuflady', width: 800 }, { kind: 'zlew', width: null }, { kind: 'zmywarka', width: null }, { kind: 'drzwi', width: null }, { kind: 'lodowka', width: null }], left: null, right: null, back: null } satisfies NonNullable<Brief['rows']>
    const [best] = plan({ lengthA: 4000, rows }).plans
    expect(best!.rows[0]!.items.slice(0, 3)).toEqual(['Płyta 600', 'Szuflady 800', 'Zlew 800'])
    expect(best!.checks.some(({ ok, text }) => !ok && text.startsWith('Płyta stoi'))).toBe(true)
  })

  it('projekt z założeniami przechodzi zapis, a uszkodzone założenia go nie psują', () => {
    const { design } = plan().plans[0]!
    expect(designSchema.parse(JSON.parse(JSON.stringify(design)))).toEqual(design)
    expect(designSchema.parse({ ...design, kitchen: { layout: 'kosmos' } }).cabinets).toHaveLength(design.cabinets.length)
  })
})

describe('założenia', () => {
  it('odrzuca zmiany spoza zakresu, a resztę przyjmuje', () => {
    const { brief: next, skipped } = mergeBrief(defaultBrief(), { lengthA: 99999, uppers: 'klapy', nieznane: 1 })
    expect(next).toEqual({ ...defaultBrief(), uppers: 'klapy' })
    expect(skipped).toEqual(['lengthA'])
  })
  it('bez AI rozumie najczęstsze życzenia', () => {
    const next = readWords(defaultBrief(), 'Dużo szuflad, piekarnik w słupku z mikrofalą, wąska zmywarka, wyspa 160 cm, fronty bez uchwytów, blat na wysokości 92 cm')
    expect(next).toMatchObject({ lower: 'szuflady', oven: 'slupek', microwave: true, dishwasher: 450, island: 1600, handles: false, worktop: 920 })
    expect(readWords(defaultBrief(), 'bez szafek górnych i bez zmywarki')).toMatchObject({ uppers: 'brak', dishwasher: 0 })
  })
})
