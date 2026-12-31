import { describe, expect, it } from 'vitest'
import { strFromU8, unzipSync } from 'fflate'

import { buildCabinet, twoSided, type Built } from '@/lib/build'
import { defaultCatalog, emptyDesign, rebind } from '@/lib/catalog'
import { buildReport } from '@/lib/cutlist'
import { dependents, explode, newAddition, renameCode, spacesOf } from '@/lib/elements'
import { evaluate, typed } from '@/lib/formula'
import { CORE_KEYS, LIBRARY, template } from '@/lib/library'
import { machineDrills, machineZip } from '@/lib/mpr'
import { pushed, snap } from '@/lib/room'
import { cabinetSchema, designSchema, type Addition, type Cabinet, type Design } from '@/lib/types'

const catalog = defaultCatalog()
const design: Design = emptyDesign(catalog)
const place = (key: string, data: Partial<Cabinet> = {}): Cabinet => ({ ...template(key)!.shape, id: key, wall: 'A', offset: 0, gap: 0, ...data })
const build = (cabinet: Cabinet, own: Partial<Design> = {}) => buildCabinet(cabinet, { ...design, ...own }, catalog)
let next = 0
const newId = () => `n${(next += 1)}`
/** Pusty korpus 1000 × 720 × 510 z pełnym wieńcem i dodanymi elementami. */
const box = (list: Array<Partial<Addition> & { kind: Addition['kind'] }>, data: Partial<Cabinet> = {}): Cabinet => {
  const additions: Addition[] = []
  for (const item of list) additions.push(newAddition(additions, item, newId()))
  return place('dolna-1d', { width: 1000, top: 'panel', sections: [], additions, ...data })
}
const find = (built: Built, code: string) => built.panels.find((panel) => panel.code === code)!
const essence = ({ panels, hardware, drawers }: Built) => ({
  hardware, drawers,
  panels: panels.map((panel) => JSON.stringify([panel.name, panel.materialId, panel.position, panel.size, panel.edging, panel.drills.map((drill) => JSON.stringify(drill)).sort()])).sort(),
})

describe('formuły', () => {
  const lookup = (name: string, field: string | null) => (field ? 18 : name === 'szerokość' ? 600 : 1)
  it('liczy działania, nawiasy, przecinek i funkcje', () => {
    expect(evaluate('szerokość/2 - 18,5*(2+1)', lookup)).toBe(244.5)
    expect(evaluate('bok_lewy.X + bok_lewy.grubość + 300', lookup)).toBe(336)
    expect(evaluate('max(100; min(szerokość; 250)) + zaokr(1,6)', lookup)).toBe(252)
    expect(evaluate('-20')).toBe(-20)
  })
  it('odrzuca błędne wpisy zamiast zgadywać', () => {
    for (const text of ['', '2+', '(3', '3)', '4 5', 'a.', '1/0', 'alert(1)', '2 $ 3']) expect(() => evaluate(text), text).toThrow()
  })
  it('pole liczby przyjmuje działania i zmianę względem obecnej wartości', () => {
    expect(typed('1 200', 5)).toBe(1200)
    expect(typed('600/2', 5)).toBe(300)
    expect(typed('+200', 500)).toBe(700)
    expect(typed('-123', 723)).toBe(600)
    expect(typed('abc', 723)).toBeNull()
  })
})

describe('rozkładanie szablonu na elementy', () => {
  it('każda szafka z biblioteki daje potem dokładnie te same formatki, otwory i okucia', () => {
    for (const joint of ['confirmat', 'dowel'] as const) for (const { key } of LIBRARY) {
      const cabinet = place(key)
      const free = explode(cabinet, design, catalog, newId)
      expect(free.sections.length === 0 || cabinet.kind === 'panel' || cabinet.kind === 'front', key).toBe(true)
      expect(essence(build(free, { joint })), key).toEqual(essence(build(cabinet, { joint })))
      expect(cabinetSchema.parse(free)).toEqual(free)
    }
  })
  it('po zmianie wysokości i szerokości zachowuje się jak szablon', () => {
    for (const { key } of LIBRARY) {
      const cabinet = place(key)
      if (cabinet.kind === 'panel' || cabinet.kind === 'front') continue
      const size = { width: cabinet.width + 40, height: cabinet.height + 120 }
      expect(essence(build({ ...explode(cabinet, design, catalog, newId), ...size })), key).toEqual(essence(build({ ...cabinet, ...size })))
    }
  })
  it('zmiany naniesione na element zostają przy nim', () => {
    const cabinet = place('slupek-polki', { edits: [{ key: 's1:drzwi:1', hidden: true, name: '', material: null, edging: {} }, { key: 'podzial:polka_stala:1', hidden: false, name: 'Wieniec środkowy', material: null, edging: {} }] })
    expect(essence(build(explode(cabinet, design, catalog, newId)))).toEqual(essence(build(cabinet)))
    expect(build(cabinet).hidden.map(({ name }) => name)).toEqual(['Drzwi'])
  })
})

describe('przegrody, półki i fronty w przestrzeniach', () => {
  it('przegroda 300 mm od boku stoi w świetle 300 mm i jest skręcona z wieńcami', () => {
    const built = build(box([{ kind: 'partition', gaps: '300' }]))
    expect(built.issues).toEqual([])
    const wall = find(built, 'przegroda_1')
    expect(wall.position[0]).toBe(318)
    expect([wall.length, wall.width]).toEqual([684, 507])
    expect(wall.drills).toHaveLength(6)
    expect(find(built, 'wieniec_dolny').drills.filter(({ through }) => through)).toHaveLength(3)
    expect(built.hardware.confirmat).toBe(6 * 2 + 6)
  })
  it('kilka przegród dzieli miejsce po równo', () => {
    const built = build(box([{ kind: 'partition', count: 3 }]))
    const xs = ['przegroda_1', 'przegroda_1b', 'przegroda_1c'].map((code) => find(built, code).position[0])
    const gap = (964 - 54) / 4
    expect(xs.map((x) => Math.round(x))).toEqual([18 + gap, 18 + 2 * gap + 18, 18 + 3 * gap + 36].map(Math.round))
  })
  it('lista przestrzeni zgadza się z podziałem', () => {
    const cabinet = box([{ kind: 'partition', gaps: '300' }, { kind: 'fixed', left: 'przegroda_1', gaps: '200' }])
    const spaces = spacesOf(build(cabinet), cabinet)
    expect(spaces.map(({ key }) => key).sort()).toEqual([
      'bok_lewy|przegroda_1|wieniec_dolny|wieniec_górny', 'przegroda_1|bok_prawy|półka_stała_1|wieniec_górny', 'przegroda_1|bok_prawy|wieniec_dolny|półka_stała_1',
    ].sort())
    expect(spaces.find(({ left }) => left === 'bok_lewy')).toMatchObject({ x: [18, 318], y: [18, 702] })
  })
  it('drzwi po obu stronach przegrody spotykają się na jej środku, a zawiasy trafiają w przegrodę', () => {
    const built = build(box([{ kind: 'partition' }, { kind: 'doors', right: 'przegroda_1', hinge: 'right' }, { kind: 'doors', left: 'przegroda_1', hinge: 'left' }]))
    expect(built.issues).toEqual([])
    const doors = built.panels.filter(({ role }) => role === 'front')
    expect(doors.map(({ width }) => width)).toEqual([497, 497])
    expect(doors[0]!.position[0] + doors[0]!.size[0]).toBe(498.5)
    // Prowadniki z obu stron są naprzeciw siebie, więc mają wspólne otwory na wylot.
    const plates = find(built, 'przegroda_1').drills.filter(({ diameter }) => diameter === 5 && true).filter(({ dir }) => dir[0] !== 0)
    expect(plates).toHaveLength(4)
    expect(plates.every(({ through }) => through)).toBe(true)
  })
  it('front wpuszczony mieści się między bokami, a szuflady przyjmują własne wysokości', () => {
    const inset = build(box([{ kind: 'doors', inset: true, count: 2 }]))
    expect(inset.issues).toEqual([])
    const [door] = inset.panels.filter(({ role }) => role === 'front')
    expect([door!.position[0], door!.position[2], door!.size[1]]).toEqual([19.5, 492, 681])
    const drawers = build(box([{ kind: 'drawers', count: 3, gaps: '140' }]))
    expect(drawers.issues).toEqual([])
    expect(drawers.panels.filter(({ name }) => name === 'Front szuflady').map(({ size }) => size[1])).toEqual([137, 287, 287])
    expect(drawers.hardware.slide).toBe(3)
  })
  it('półki po obu stronach przegrody mają wspólne otwory', () => {
    const built = build(box([{ kind: 'partition' }, { kind: 'shelf', right: 'przegroda_1' }, { kind: 'shelf', left: 'przegroda_1' }]))
    expect(built.issues).toEqual([])
    const pins = find(built, 'przegroda_1').drills.filter(({ dir }) => dir[0] !== 0)
    expect(pins).toHaveLength(6)
    expect(pins.every(({ through }) => through)).toBe(true)
  })
  it('otwory z dwóch stron dostają osobny program, a każdy leży w formatce', () => {
    const cabinet = box([{ kind: 'partition' }, { kind: 'shelf', right: 'przegroda_1', count: 2 }, { kind: 'shelf', left: 'przegroda_1' }])
    const wall = find(build(cabinet), 'przegroda_1')
    expect(twoSided(wall)).toBe(true)
    const report = buildReport({ ...design, cabinets: [cabinet] }, catalog)
    const files = unzipSync(machineZip(report, catalog, 'Test'))
    const names = Object.keys(files).filter((name) => name.includes('przegroda'))
    expect(names).toHaveLength(2)
    const count = (name: string) => strFromU8(files[name]!).split('BohrVert').length - 1
    expect(names.reduce((sum, name) => sum + count(name), 0)).toBe(wall.drills.filter(({ dir }) => dir[0] !== 0).length)
    for (const drill of machineDrills(wall)) expect(drill.x >= 0 && drill.x <= wall.length && drill.y >= 0 && drill.y <= wall.width).toBe(true)
  })
  it('przy kołkach wieniec górny jest wiercony od spodu, więc obraca się go raz, bez drugiego programu', () => {
    const built = build(box([{ kind: 'partition' }]), { joint: 'dowel' })
    expect(find(built, 'wieniec_górny').face).toEqual([0, -1, 0])
    expect(built.panels.some(twoSided)).toBe(false)
    expect(built.hardware.dowel).toBe(18)
  })
})

describe('formuły i zmienne w szafce', () => {
  it('swobodna formatka liczy się z formuł i zmiennych, także po zmianie szerokości', () => {
    const list = [{ kind: 'partition' as const, gaps: 'nisza' }, { kind: 'board' as const, plane: 'flat' as const, x: 'przegroda_1.X + przegroda_1.grubość', y: 'wieniec_dolny.Y + wieniec_dolny.grubość + 300', z: '-20', length: 'bok_prawy.X - przegroda_1.X - przegroda_1.grubość', width: 'głębokość - 60' }]
    const cabinet = box(list, { variables: [{ name: 'nisza', value: 'szerokość/4' }] })
    const panel = find(build(cabinet), 'formatka_1')
    expect(panel.position).toEqual([286, 318, 40])
    expect(panel.size).toEqual([696, 18, 450])
    expect(find(build({ ...cabinet, width: 1200 }), 'formatka_1').size[0]).toBe(1182 - 300 - 36)
  })
  it('błąd w formule zatrzymuje tylko swój element i mówi, co jest nie tak', () => {
    const cabinet = box([{ kind: 'partition', gaps: 'przegroda_2.X' }, { kind: 'partition', gaps: 'przegroda_1.X' }, { kind: 'board', x: 'nieznane.X' }, { kind: 'shelf' }])
    const built = build(cabinet)
    expect(find(built, 'półka_1')).toBeDefined()
    expect(built.panels.some(({ role }) => role === 'partition')).toBe(false)
    expect(Object.keys(built.faults)).toHaveLength(3)
    expect(built.issues.join(' ')).toContain('Nie ma elementu „nieznane”')
    expect(built.hardware.shelfPin).toBe(4)
  })
  it('błąd elementu nie usuwa tego, od czego zależał', () => {
    const built = build(box([{ kind: 'board', x: 'przegroda_1.X', length: '0' }, { kind: 'partition' }]))
    expect(find(built, 'przegroda_1')).toBeDefined()
  })
  it('kolizja jest wykryta', () => {
    const built = build(box([{ kind: 'partition' }, { kind: 'fixed' }]))
    expect(built.issues.join(' ')).toContain('Kolizja')
  })
  it('zmiana nazwy poprawia formuły, a element w użyciu jest znany', () => {
    const cabinet = box([{ kind: 'partition' }, { kind: 'shelf', left: 'przegroda_1', gaps: 'przegroda_1.grubość + 100' }])
    const id = cabinet.additions[0]!.id
    expect(dependents(cabinet, id)).toHaveLength(1)
    const renamed = renameCode(cabinet, id, 'środek')
    if (typeof renamed === 'string') throw new Error(renamed)
    expect(renamed.additions[1]).toMatchObject({ left: 'środek', gaps: 'środek.grubość + 100' })
    expect(build(renamed).panels.map(({ size, position }) => [size, position])).toEqual(build(cabinet).panels.map(({ size, position }) => [size, position]))
    expect(typeof renameCode(cabinet, id, 'bok lewy')).toBe('string')
  })
})

describe('zmiany pojedynczych elementów', () => {
  const edit = (data: object) => ({ key: '', hidden: false, name: '', material: null, edging: {}, ...data })
  it('ukryty element znika z rozpiski razem ze swoimi okuciami i otworami', () => {
    const cabinet = place('dolna-1d')
    const built = build({ ...cabinet, edits: [edit({ key: 's1:drzwi:1', hidden: true }), edit({ key: 's1:polka:1', hidden: true })] })
    expect(built.panels.map(({ name }) => name)).toEqual(['Bok lewy', 'Bok prawy', 'Wieniec dolny', 'Trawers przedni', 'Trawers tylny', 'Plecy'])
    expect(built.hardware).toEqual({ confirmat: 14, leg: 4 })
    expect(find(built, 'bok_lewy').drills).toHaveLength(7)
  })
  it('materiał i okleina zmieniają się na jednej formatce, a inna grubość jest odrzucana', () => {
    const cabinet = place('dolna-1d', { edits: [edit({ key: 'bok_lewy', material: 'plyta-dab-18', edging: { bottom: 'abs-2', front: null } })] })
    const side = find(build(cabinet), 'bok_lewy')
    expect(side.materialId).toBe('plyta-dab-18')
    expect(side.edging).toEqual({ x0: 'abs-2', x1: null, y0: null, y1: null })
    const wrong = build(place('dolna-1d', { edits: [edit({ key: 'bok_lewy', material: 'plyta-biala-16' })] }))
    expect(find(wrong, 'bok_lewy').materialId).toBe(design.materials.carcass)
    expect(wrong.issues.join(' ')).toContain('inną grubość')
  })
  it('zapisane wcześniej projekty wczytują się bez nowych pól, a usunięta płyta nie zostaje w zmianach', () => {
    const { variables, additions, edits, ...old } = place('dolna-1d')
    expect([variables, additions, edits]).toEqual([[], [], []])
    expect(designSchema.parse({ ...design, cabinets: [old] }).cabinets[0]).toEqual(place('dolna-1d'))
    const changed = { ...design, cabinets: [box([{ kind: 'shelf', material: 'plyta-dab-18' }], { edits: [edit({ key: 'bok_lewy', material: 'plyta-dab-18', edging: { front: 'abs-2' } })] })] }
    const smaller = { ...catalog, boards: catalog.boards.filter(({ id }) => id !== 'plyta-dab-18'), edges: catalog.edges.slice(0, 1) }
    const [cabinet] = rebind(changed, smaller).cabinets
    expect(cabinet!.additions[0]!.material).toBe('carcass')
    expect(cabinet!.edits[0]).toMatchObject({ material: null, edging: {} })
  })
})

describe('ustawianie w pomieszczeniu', () => {
  const room = { ...design, room: { ...design.room, width: 3000, depth: 3000, height: 2600 } }
  const at = (id: string, offset: number, data: Partial<Cabinet> = {}) => place('dolna-1d', { id, offset, width: 600, ...data })
  it('dosuwa do sąsiada, ściany i sufitu, a pomija szafki na innej wysokości', () => {
    const own = at('b', 1500)
    const full = { ...room, cabinets: [at('a', 0), own, { ...place('gorna-1d'), id: 'g', offset: 800, width: 600 }] }
    expect(pushed(full, own, 'left')).toEqual({ offset: 600 })
    expect(pushed(full, own, 'right')).toEqual({ offset: 2400 })
    expect(pushed(full, own, 'up')).toEqual({ elevation: 2600 - own.height })
    expect(pushed(full, own, 'down')).toEqual({ elevation: 0 })
  })
  it('przyciąga do sąsiada, a z klawiszem Ctrl zostawia dokładny wymiar', () => {
    const own = at('b', 1500)
    const full = { ...room, cabinets: [at('a', 0), own] }
    expect(snap(full, own, 623, false)).toBe(600)
    expect(snap(full, own, 623, true)).toBe(623)
    expect(snap(full, own, 5000, true)).toBe(2400)
  })
})

describe('przestrzenie', () => {
  it('nie wskazuje przestrzeni, w której leży krótka płyta', () => {
    const cabinet = box([{ kind: 'partition' }, { kind: 'board', x: '18', y: '300', z: '0', length: '200', width: '400' }])
    const built = build(cabinet)
    const board = built.panels.find((panel) => panel.code.startsWith('formatka'))!
    const spaces = spacesOf(built, cabinet)
    expect(spaces.length).toBeGreaterThan(1)
    for (const { x, y } of spaces) expect(board.position[0] < x[1] - 1 && board.position[0] + board.size[0] > x[0] + 1 && board.position[1] < y[1] - 1 && board.position[1] + board.size[1] > y[0] + 1).toBe(false)
  })
})

describe('biblioteka', () => {
  it('każdy proponowany wymiar buduje się bez uwag', () => {
    const bad: string[] = []
    for (const { key, widths = [null], heights = [null] } of LIBRARY) for (const width of widths) for (const height of heights) {
      const { issues } = build(place(key, { ...(width && { width }), ...(height && { height }) }))
      if (issues.length > 0) bad.push(`${key} ${width}×${height}: ${issues.join(' ')}`)
    }
    expect(bad).toEqual([])
  })
  it('odczyt rysunku zna tylko istniejące szablony', () => {
    for (const key of CORE_KEYS) expect(template(key), key).toBeDefined()
  })
})
