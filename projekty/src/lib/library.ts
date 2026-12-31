import { newAddition } from './elements'
import type { Addition, AdditionKind, CabinetShape, Section } from './types'

/** Biblioteka gotowych szafek. Każdą można po wstawieniu dowolnie zmienić i zapisać jako własną. */

const section = (kind: Section['kind'], data: Partial<Section> = {}): Section => ({ id: 's1', kind, height: null, count: kind === 'doors' ? 1 : kind === 'drawers' ? 3 : 0, shelves: 0, hinge: 'left', rail: false, cover: false, ...data })
const stack = (...sections: Section[]): Section[] => sections.map((item, index) => ({ ...item, id: `s${index + 1}` }))

const common = { back: true, blind: 0, blindSide: 'left' as const, carcass: null, front: null, variables: [], additions: [], edits: [] }
const base = (name: string, width: number, sections: Section[], data: Partial<CabinetShape> = {}): CabinetShape => ({
  ...common, name, kind: 'base', width, height: 720, depth: 510, elevation: 100, sections, top: 'stretchers', worktop: true, ...data,
})
const wall = (name: string, width: number, sections: Section[], data: Partial<CabinetShape> = {}): CabinetShape => ({
  ...common, name, kind: 'wall', width, height: 720, depth: 300, elevation: 1400, sections, top: 'panel', worktop: false, ...data,
})
const tall = (name: string, width: number, sections: Section[], data: Partial<CabinetShape> = {}): CabinetShape => ({
  ...common, name, kind: 'tall', width, height: 2020, depth: 560, elevation: 100, sections, top: 'panel', worktop: false, ...data,
})

/** Elementy dodane jak w edytorze szafki: przegrody, półki i fronty opisane nazwami i formułami. */
const inside = (...items: Array<Partial<Addition> & { kind: AdditionKind }>): Partial<CabinetShape> => {
  const additions: Addition[] = []
  items.forEach((item, index) => additions.push(newAddition(additions, item, `e${index + 1}`)))
  return { additions, sections: [] }
}
/** Dwie części rozdzielone przegrodą: lewa i prawa. */
const LEFT = { right: 'przegroda_1' }
const RIGHT = { left: 'przegroda_1' }
const extra = (name: string, width: number, height: number, depth: number, elevation: number, worktop = false): CabinetShape => ({ ...common, name, kind: 'panel', width, height, depth, elevation, sections: [], top: 'panel', back: false, worktop })
const wardrobe = { height: 2300, depth: 580, elevation: 80 }
const doors = (data: Partial<Section> = {}) => section('doors', data)
const flap = (data: Partial<Section> = {}) => section('doors', { hinge: 'up', ...data })
const pull = (data: Partial<Section> = {}) => section('doors', { hinge: 'none', ...data })
const drawers = (count: number, height: number | null = null) => section('drawers', { count, height })
const niche = (height: number | null = null) => section('niche', { height })
const open = (shelves = 0, height: number | null = null, data: Partial<Section> = {}) => section('open', { shelves, height, ...data })

/** Typowe szerokości i wysokości do wyboru jednym kliknięciem. Każdy inny wymiar można wpisać. */
export type Template = { key: string; group: string; shape: CabinetShape; widths?: number[]; heights?: number[] }

const ONE = [300, 350, 400, 450, 500, 600]
const TWO = [600, 700, 800, 900]
const DRAWERS = [400, 450, 500, 600, 700, 800, 900, 1000]
const UPPER = [360, 480, 600, 720, 900]
const FLAPS = [500, 600, 700, 800, 900, 1000]
const SHELVED = FLAPS.slice(0, -1)
const CARGO = [150, 200, 300, 400]
const TALL = [1400, 2020, 2220, 2400]

type Row = [key: string, shape: CabinetShape, widths?: number[], heights?: number[]]
const group = (name: string, rows: Row[]): Template[] => rows.map(([key, shape, widths, heights]) => ({ key, group: name, shape, ...(widths && { widths }), ...(heights && { heights }) }))

export const LIBRARY: Template[] = [
  ...group('Dolne z drzwiami', [
    ['dolna-1d', base('Dolna 1 drzwi', 450, stack(doors({ shelves: 1 }))), ONE],
    ['dolna-2d', base('Dolna 2 drzwi', 800, stack(doors({ count: 2, shelves: 1 }))), TWO],
    ['dolna-1d-2p', base('Dolna 1 drzwi, 2 półki', 450, stack(doors({ shelves: 2 }))), ONE],
    ['dolna-2d-2p', base('Dolna 2 drzwi, 2 półki', 800, stack(doors({ count: 2, shelves: 2 }))), TWO],
    ['dolna-przegroda', base('Dolna 2 drzwi z przegrodą', 1000, [], inside({ kind: 'partition' }, { kind: 'shelf', ...LEFT }, { kind: 'shelf', ...RIGHT, gaps: '260' }, { kind: 'doors', ...LEFT }, { kind: 'doors', ...RIGHT, hinge: 'right' })), [800, 900, 1000, 1200]],
    ['dolna-3d', base('Dolna 3 drzwi', 1200, [], inside({ kind: 'partition', gaps: 'szerokość/3 - 1.5*płyta' }, { kind: 'shelf', ...LEFT }, { kind: 'shelf', ...RIGHT, gaps: '260' }, { kind: 'doors', ...LEFT }, { kind: 'doors', ...RIGHT, count: 2 })), [1200, 1350]],
    ['dolna-plytka-1d', base('Dolna płytka 1 drzwi', 450, stack(doors({ shelves: 1 })), { depth: 320, worktop: false, top: 'panel' }), ONE],
    ['dolna-plytka-2d', base('Dolna płytka 2 drzwi', 800, stack(doors({ count: 2, shelves: 1 })), { depth: 320, worktop: false, top: 'panel' }), TWO],
  ]),
  ...group('Dolne z szufladami', [
    ['dolna-szuflady', base('Dolna 3 szuflady', 600, stack(drawers(3))), DRAWERS],
    ['dolna-2-szuflady', base('Dolna 2 głębokie szuflady', 800, stack(drawers(2))), DRAWERS],
    ['dolna-szuflady-sztucce', base('Dolna 2 głębokie szuflady i sztućce', 800, [], inside({ kind: 'drawers', count: 3, gaps: '(wysokość - 140)/2; (wysokość - 140)/2' })), DRAWERS],
    ['dolna-4-szuflady', base('Dolna 4 szuflady', 450, stack(drawers(4))), DRAWERS],
    ['dolna-szuflada-drzwi', base('Dolna szuflada i drzwi', 500, stack(doors({ shelves: 1 }), drawers(1, 160))), ONE],
    ['dolna-szuflada-2d', base('Dolna szuflada i 2 drzwi', 800, stack(doors({ count: 2, shelves: 1 }), drawers(1, 160))), TWO],
    ['dolna-2-szuflady-drzwi', base('Dolna 2 szuflady i drzwi', 500, stack(doors(), drawers(2, 300))), ONE],
    ['dolna-szuflady-podwojna', base('Dolna 2 × 3 szuflady', 1200, [], inside({ kind: 'partition' }, { kind: 'drawers', ...LEFT, count: 3 }, { kind: 'drawers', ...RIGHT, count: 3 })), [1000, 1200, 1400, 1600]],
    ['dolna-szuflady-i-drzwi-obok', base('Dolna szuflady i drzwi obok siebie', 1000, [], inside({ kind: 'partition' }, { kind: 'drawers', ...LEFT, count: 3 }, { kind: 'shelf', ...RIGHT }, { kind: 'doors', ...RIGHT, hinge: 'right' })), [900, 1000, 1200]],
    ['dolna-szuflada-otwarta', base('Dolna szuflada i półki otwarte', 500, stack(open(1), drawers(1, 160)), { top: 'panel' }), ONE],
  ]),
  ...group('Dolne pod sprzęt i zlew', [
    ['dolna-zlew', base('Zlewozmywakowa', 800, stack(doors({ count: 2 })), { back: false }), TWO],
    ['dolna-zlew-1d', base('Zlewozmywakowa 1 drzwi', 500, stack(doors()), { back: false }), [450, 500, 600]],
    ['dolna-zlew-kosz', base('Zlewozmywakowa z wysuwanym koszem', 600, stack(pull()), { back: false }), [450, 500, 600]],
    ['dolna-piekarnik', base('Pod piekarnik', 600, stack(drawers(1), niche(595)), { back: false })],
    ['dolna-piekarnik-kompakt', base('Pod piekarnik kompaktowy', 600, stack(drawers(1), niche(455)), { back: false })],
    ['dolna-plyta-szuflady', base('Pod płytę 2 szuflady', 800, stack(drawers(2))), [600, 700, 800, 900]],
    ['dolna-plyta-3-szuflady', base('Pod płytę 3 szuflady', 600, [], inside({ kind: 'drawers', count: 3, gaps: '(wysokość - 160)/2; (wysokość - 160)/2' })), [600, 700, 800, 900]],
    ['dolna-plyta-drzwi', base('Pod płytę 2 drzwi', 600, stack(doors({ count: 2, shelves: 1 }))), [600, 700, 800, 900]],
    ['front-zmywarka', base('Zmywarka do zabudowy', 600, stack(doors()), { kind: 'front', back: false }), [450, 600]],
    ['front-lodowka', base('Lodówka lub zamrażarka podblatowa', 600, stack(doors()), { kind: 'front', back: false }), [500, 600]],
    ['front-pralka', base('Pralka podblatowa za frontem', 600, stack(doors()), { kind: 'front', back: false })],
    ['dolna-mikrofala', base('Dolna z mikrofalówką', 600, stack(drawers(1), niche(380)), { back: false })],
    ['dolna-wino', base('Chłodziarka do wina, obudowa', 300, stack(niche()), { back: false, top: 'panel' }), [186, 300, 336, 600]],
  ]),
  ...group('Dolne cargo i otwarte', [
    ['dolna-cargo', base('Cargo dolne', 150, stack(pull())), CARGO],
    ['dolna-kosz', base('Kosz na odpady wysuwany', 450, stack(pull())), [300, 400, 450, 500, 600]],
    ['dolna-szuflada-cargo', base('Szuflada i cargo', 400, stack(pull(), drawers(1, 160))), [300, 400, 450]],
    ['dolna-otwarta', base('Dolna otwarta', 300, stack(open(2)), { top: 'panel' }), [200, 300, 400, 600]],
    ['dolna-butelki', base('Półki na butelki', 200, stack(open(5)), { top: 'panel' }), [150, 200, 300]],
    ['dolna-koncowa', base('Regał kończący ciąg', 300, stack(open(2)), { top: 'panel', back: true, depth: 510 }), [200, 250, 300]],
    ['dolna-blachy', base('Dolna na blachy i deski', 300, [], inside({ kind: 'partition', count: 2 }, { kind: 'doors' })), [300, 400]],
  ]),
  ...group('Narożne', [
    ['dolna-narozna', base('Narożna ślepa', 1100, stack(doors()), { blind: 600 }), [1000, 1050, 1100, 1200]],
    ['dolna-narozna-prawa', base('Narożna ślepa prawa', 1100, stack(doors()), { blind: 600, blindSide: 'right' }), [1000, 1050, 1100, 1200]],
    ['gorna-narozna', wall('Górna narożna ślepa', 700, stack(doors({ shelves: 2 })), { blind: 330 }), [650, 700, 800, 900], UPPER.slice(2)],
    ['gorna-narozna-prawa', wall('Górna narożna ślepa prawa', 700, stack(doors({ shelves: 2 })), { blind: 330, blindSide: 'right' }), [650, 700, 800, 900], UPPER.slice(2)],
    ['blenda-narozna', extra('Blenda narożna', 72, 720, 18, 100)],
  ]),
  ...group('Górne z drzwiami', [
    ['gorna-1d', wall('Górna 1 drzwi', 450, stack(doors({ shelves: 2 }))), ONE, UPPER],
    ['gorna-2d', wall('Górna 2 drzwi', 800, stack(doors({ count: 2, shelves: 2 }))), TWO, UPPER],
    ['gorna-3p', wall('Górna wysoka 1 drzwi, 3 półki', 450, stack(doors({ shelves: 3 })), { height: 900 }), ONE, [900, 1000, 1080]],
    ['gorna-3p-2d', wall('Górna wysoka 2 drzwi, 3 półki', 800, stack(doors({ count: 2, shelves: 3 })), { height: 900 }), TWO, [900, 1000, 1080]],
    ['gorna-przegroda', wall('Górna 2 drzwi z przegrodą', 1000, [], inside({ kind: 'partition' }, { kind: 'shelf', ...LEFT, count: 2 }, { kind: 'shelf', ...RIGHT, count: 2, gaps: '150; 260' }, { kind: 'doors', ...LEFT }, { kind: 'doors', ...RIGHT, hinge: 'right' })), [800, 900, 1000, 1200]],
    ['gorna-ociekarka', wall('Górna z ociekarką', 800, stack(doors({ count: 2 }))), [600, 800, 900], [600, 720]],
    ['gorna-ociekarka-1d', wall('Górna z ociekarką 1 drzwi', 500, stack(doors())), [400, 450, 500, 600], [600, 720]],
    ['gorna-wneka-drzwi', wall('Górna z otwartą wnęką na dole', 600, stack(open(0, 260), doors({ shelves: 1 }))), ONE, [720, 900]],
    ['gorna-wneka-2d', wall('Górna 2 drzwi z otwartą wnęką', 800, stack(open(0, 260), doors({ count: 2, shelves: 1 }))), TWO, [720, 900]],
    ['gorna-gleboka', wall('Górna głęboka 2 drzwi', 800, stack(doors({ count: 2, shelves: 2 })), { depth: 400 }), TWO, UPPER],
  ]),
  ...group('Górne z klapami', [
    ['gorna-klapa', wall('Górna klapa', 800, stack(flap()), { height: 360 }), FLAPS, [300, 360, 480]],
    ['gorna-klapa-polka', wall('Górna klapa z półką', 800, stack(flap({ shelves: 1 })), { height: 480 }), SHELVED, [480, 600]],
    ['gorna-2-klapy', wall('Górna 2 klapy', 800, stack(flap(), flap())), FLAPS, [600, 720, 900]],
    ['gorna-wneka-klapa', wall('Górna klapa z otwartą wnęką na dole', 800, stack(open(0, 300), flap())), FLAPS, [600, 720]],
    ['gorna-klapa-drzwi', wall('Górna drzwi, a nad nimi klapa', 600, stack(doors({ shelves: 1 }), flap({ height: 300 })), { height: 900 }), [500, 600], [900, 1000]],
  ]),
  ...group('Górne pod sprzęt i otwarte', [
    ['gorna-okap', wall('Nad okap', 600, stack(doors()), { height: 400, elevation: 1720 }), [500, 600], [300, 400, 500]],
    ['gorna-okap-klapa', wall('Nad okap z klapą', 600, stack(flap()), { height: 400, elevation: 1720 }), [600, 800, 900], [300, 400, 500]],
    ['gorna-okap-zabudowany', wall('Górna z okapem podszafkowym', 600, stack(doors())), [500, 600], UPPER.slice(2)],
    ['gorna-okap-teleskop', wall('Górna z okapem i półką', 600, stack(doors({ count: 2, shelves: 1 }))), [600, 800, 900], UPPER.slice(2)],
    ['gorna-mikrofala', wall('Górna z mikrofalówką', 600, stack(niche(380), doors()), { depth: 380 }), [600], [720, 900]],
    ['gorna-otwarta', wall('Górna otwarta', 400, stack(open(2))), [200, 300, 400, 600, 800], UPPER],
    ['gorna-otwarta-niska', wall('Półka otwarta podwieszana', 800, stack(open()), { height: 300 }), [600, 800, 900], [250, 300, 360]],
    ['gorna-koncowa', wall('Górna otwarta kończąca ciąg', 200, stack(open(2))), [150, 200, 250, 300], UPPER],
    ['gorna-kieliszki', wall('Górna otwarta z przegrodami', 600, [], inside({ kind: 'partition', count: 2 }, { kind: 'shelf', ...LEFT })), [600, 800], [480, 600, 720]],
  ]),
  ...group('Nadstawki do sufitu', [
    ['nadstawka-1d', wall('Nadstawka 1 drzwi', 450, stack(doors()), { height: 360, elevation: 2120 }), ONE, [250, 300, 360, 450]],
    ['nadstawka-2d', wall('Nadstawka 2 drzwi', 800, stack(doors({ count: 2 })), { height: 360, elevation: 2120 }), TWO, [250, 300, 360, 450]],
    ['nadstawka-klapa', wall('Nadstawka z klapą', 800, stack(flap()), { height: 360, elevation: 2120 }), FLAPS, [250, 300, 360, 450]],
    ['nadstawka-gleboka', wall('Nadstawka głęboka nad słupek', 600, stack(doors({ count: 2 })), { height: 360, depth: 560, elevation: 2120 }), [600, 800, 900], [250, 300, 360, 450]],
    ['nadstawka-gleboka-klapa', wall('Nadstawka głęboka z klapą', 600, stack(flap()), { height: 360, depth: 560, elevation: 2120 }), [600, 800, 900], [250, 300, 360, 450]],
  ]),
  ...group('Słupki', [
    ['slupek-polki', tall('Słupek z półkami', 600, stack(doors({ height: 1000, shelves: 2 }), doors({ shelves: 2 }))), ONE.slice(2), TALL.slice(1)],
    ['slupek-2d', tall('Słupek podwójny z półkami', 800, stack(doors({ height: 1000, count: 2, shelves: 2 }), doors({ count: 2, shelves: 2 }))), TWO, TALL.slice(1)],
    ['slupek-polslupek', tall('Półsłupek z półkami', 600, stack(doors({ shelves: 3 })), { height: 1400 }), ONE.slice(2), [1200, 1400, 1500]],
    ['slupek-cargo', tall('Cargo wysokie', 300, stack(pull())), [300, 400, 450, 500], TALL.slice(1, 3)],
    ['slupek-szuflady', tall('Słupek z szufladami i drzwiami', 600, stack(drawers(3, 720), doors({ shelves: 3 }))), [450, 500, 600], TALL.slice(1)],
    ['slupek-4-szuflady', tall('Spiżarnia 4 szuflady i drzwi', 600, stack(drawers(4, 1000), doors({ shelves: 2 }))), [450, 500, 600], TALL.slice(1)],
    ['slupek-gospodarczy', tall('Słupek gospodarczy na mop i odkurzacz', 600, [], inside({ kind: 'fixed', gaps: '1600' }, { kind: 'doors', bottom: 'wieniec_dolny', top: 'półka_stała_1' }, { kind: 'doors', bottom: 'półka_stała_1' })), [400, 450, 500, 600], TALL.slice(2)],
    ['slupek-otwarty', tall('Słupek otwarty', 400, stack(open(4))), [300, 400, 500, 600], TALL.slice(1)],
    ['slupek-barek', tall('Słupek z otwartą wnęką kawową', 600, stack(doors({ height: 860, shelves: 1 }), open(0, 500), doors({ shelves: 1 }))), [500, 600], TALL.slice(1)],
    ['slupek-barek-2d', tall('Barek kawowy, 2 drzwi', 900, stack(drawers(3, 860), open(1, 560), doors({ count: 2, shelves: 1 }))), [800, 900], TALL.slice(1)],
  ]),
  ...group('Słupki na sprzęt', [
    ['slupek-piekarnik', tall('Słupek na piekarnik', 600, stack(drawers(2, 600), niche(595), doors({ shelves: 1 }))), [600], TALL.slice(1)],
    ['slupek-piekarnik-drzwi', tall('Słupek na piekarnik, drzwi na dole', 600, stack(doors({ height: 600, shelves: 1 }), niche(595), doors({ shelves: 1 }))), [600], TALL.slice(1)],
    ['slupek-piekarnik-mikrofala', tall('Słupek na piekarnik i mikrofalówkę', 600, stack(drawers(2, 600), niche(595), niche(380), doors())), [600], TALL.slice(1)],
    ['slupek-kompakty', tall('Słupek na 2 sprzęty kompaktowe', 600, stack(drawers(2, 600), niche(455), niche(455), doors())), [600], TALL.slice(1)],
    ['slupek-polslupek-piekarnik', tall('Półsłupek na piekarnik', 600, stack(drawers(2), niche(595)), { height: 1300, back: false }), [600], [1200, 1300, 1400]],
    ['slupek-lodowka', tall('Obudowa lodówki', 600, stack(niche(1780), doors()), { back: false, height: 2220 }), [600], [2100, 2220, 2400]],
    ['slupek-lodowka-fronty', tall('Lodówka do zabudowy, 2 fronty i szafka', 600, [], { ...inside({ kind: 'fixed', gaps: '1780' }, { kind: 'doors', top: '720' }, { kind: 'doors', bottom: '720', top: 'półka_stała_1' }, { kind: 'doors', bottom: 'półka_stała_1' }), back: false, height: 2220 }), [600], [2100, 2220, 2400]],
    ['slupek-lodowka-dwa-fronty', tall('Lodówka do zabudowy, 2 fronty', 600, [], { ...inside({ kind: 'doors', top: '720' }, { kind: 'doors', bottom: '720' }), back: false, height: 1820 }), [600], [1820, 1850, 1900]],
    ['slupek-lodowka-szeroka', tall('Obudowa lodówki side by side', 960, stack(niche(1820), doors({ count: 2 })), { back: false, height: 2220 }), [900, 960, 1000], [2200, 2220, 2400]],
    ['slupek-pralka', tall('Zabudowa pralki', 660, stack(niche(900), doors({ count: 2, shelves: 3 })), { back: false, height: 2300, depth: 600, elevation: 0 }), [660, 700], [2020, 2300, 2400]],
    ['slupek-pralka-drzwi', tall('Pralka za drzwiami', 700, stack(niche(900), doors({ count: 2, shelves: 3, cover: true })), { back: false, height: 2300, depth: 600, elevation: 0 }), [660, 700], [2020, 2300, 2400]],
    ['slupek-pralka-suszarka', tall('Pralka i suszarka w słupku', 680, stack(niche(900), niche(900), doors({ count: 2 })), { back: false, height: 2300, depth: 650, elevation: 0 }), [660, 680, 700], [2300, 2400]],
  ]),
  ...group('Wyspa i barek', [
    ['wyspa-szuflady', base('Wyspa: szuflady', 900, stack(drawers(3)), { depth: 560 }), DRAWERS],
    ['wyspa-drzwi', base('Wyspa: drzwi', 800, stack(doors({ count: 2, shelves: 1 })), { depth: 560 }), TWO],
    ['wyspa-regal', base('Wyspa: regał boczny', 300, stack(open(2)), { depth: 560, top: 'panel' }), [200, 300, 400]],
    ['wyspa-tyl', extra('Panel tylny wyspy', 900, 820, 18, 0), [600, 900, 1200]],
    ['barek-noga', extra('Noga barku', 18, 1050, 400, 0)],
    ['barek-blat', extra('Blat barku', 1200, 18, 400, 1050), [900, 1200, 1500, 1800]],
  ]),
  ...group('Szafy i garderoba', [
    ['szafa-drazek', tall('Szafa z drążkiem', 900, stack(doors({ count: 2, shelves: 1, rail: true })), wardrobe), TWO, [2020, 2300, 2500]],
    ['szafa-polki', tall('Szafa z półkami', 500, stack(doors({ shelves: 5 })), wardrobe), ONE.slice(2), [2020, 2300, 2500]],
    ['szafa-szuflady', tall('Szafa z szufladami i drążkiem', 900, stack(drawers(3, 660), doors({ count: 2, rail: true })), wardrobe), TWO, [2020, 2300, 2500]],
    ['szafa-podzial', tall('Szafa 2 drzwi: drążek i półki', 1000, [], { ...inside({ kind: 'partition' }, { kind: 'rail', ...LEFT }, { kind: 'shelf', ...RIGHT, count: 5 }, { kind: 'doors', ...LEFT }, { kind: 'doors', ...RIGHT, hinge: 'right' }), ...wardrobe }), [900, 1000, 1100, 1200], [2020, 2300, 2500]],
    ['szafa-3d', tall('Szafa 3 drzwi: półki i drążek', 1350, [], { ...inside({ kind: 'partition', gaps: 'szerokość/3 - 1.5*płyta' }, { kind: 'shelf', ...LEFT, count: 5 }, { kind: 'rail', ...RIGHT }, { kind: 'doors', ...LEFT }, { kind: 'doors', ...RIGHT, count: 2 }), ...wardrobe }), [1200, 1350, 1500], [2020, 2300, 2500]],
    ['szafa-4d', tall('Szafa 4 drzwi: 2 części', 1800, [], { ...inside({ kind: 'partition' }, { kind: 'rail', ...LEFT }, { kind: 'shelf', ...RIGHT, count: 5 }, { kind: 'doors', ...LEFT, count: 2 }, { kind: 'doors', ...RIGHT, count: 2 }), ...wardrobe }), [1600, 1800], [2020, 2300, 2500]],
    ['szafa-dlugie', tall('Szafa na długie ubrania', 600, stack(doors({ rail: true })), wardrobe), [500, 600], [2020, 2300, 2500]],
    ['garderoba-drazek', tall('Garderoba: drążek i półka', 900, stack(open(0, null, { rail: true }), open(0, 350)), wardrobe), [600, 800, 900], [2020, 2300, 2500]],
    ['garderoba-2-drazki', tall('Garderoba: 2 drążki', 900, stack(open(0, null, { rail: true }), open(0, null, { rail: true })), wardrobe), [600, 800, 900], [2020, 2300, 2500]],
    ['garderoba-polki', tall('Garderoba: półki', 600, stack(open(6)), wardrobe), [400, 500, 600, 800], [2020, 2300, 2500]],
    ['garderoba-szuflady', tall('Garderoba: szuflady i drążek', 900, stack(drawers(3, 660), open(0, null, { rail: true })), wardrobe), [600, 800, 900], [2020, 2300, 2500]],
    ['garderoba-buty', tall('Garderoba: półki na buty', 800, stack(open(8)), { ...wardrobe, depth: 350 }), [600, 800, 900], [2020, 2300]],
  ]),
  ...group('Przedpokój', [
    ['przedpokoj-buty', base('Szafka na buty', 800, stack(doors({ count: 2, shelves: 3 })), { height: 1000, depth: 340, elevation: 60, top: 'panel', worktop: false }), TWO, [800, 1000, 1200]],
    ['przedpokoj-siedzisko-szuflada', base('Siedzisko z szufladą', 900, stack(drawers(1)), { height: 380, depth: 400, elevation: 60, top: 'panel', worktop: false }), DRAWERS],
    ['przedpokoj-siedzisko-otwarte', base('Siedzisko otwarte na buty', 900, stack(open(1)), { height: 420, depth: 400, elevation: 0, top: 'panel', worktop: false }), [600, 800, 900]],
    ['przedpokoj-siedzisko-podwojne', base('Siedzisko z 2 szufladami obok siebie', 1200, [], { ...inside({ kind: 'partition' }, { kind: 'drawers', ...LEFT }, { kind: 'drawers', ...RIGHT }), height: 380, depth: 400, elevation: 60, top: 'panel', worktop: false }), [1000, 1200, 1400]],
    ['przedpokoj-panel', extra('Panel na wieszaki', 900, 1500, 18, 460), [600, 900, 1200]],
    ['przedpokoj-nadstawka', wall('Szafka nad wieszakiem', 900, stack(doors({ count: 2 })), { height: 400, depth: 340, elevation: 1980 }), TWO, [300, 400, 450]],
    ['przedpokoj-konsola', wall('Konsola wisząca z szufladą', 800, stack(drawers(1)), { height: 200, depth: 320, elevation: 700 }), [600, 800, 900]],
  ]),
  ...group('Łazienka', [
    ['lazienka-szuflada', wall('Szuflada podwieszana', 600, stack(drawers(1)), { height: 180, depth: 400, elevation: 295 }), DRAWERS],
    ['lazienka-2-szuflady', wall('Umywalkowa 2 szuflady', 800, stack(drawers(2)), { height: 500, depth: 460, elevation: 350 }), [600, 700, 800, 900, 1000, 1200]],
    ['lazienka-umywalka-2d', wall('Umywalkowa 2 drzwi', 800, stack(doors({ count: 2 })), { height: 550, depth: 460, elevation: 300, back: false }), TWO],
    ['lazienka-umywalka-1d', wall('Umywalkowa mała', 450, stack(doors()), { height: 550, depth: 350, elevation: 300, back: false }), [400, 450, 500, 600]],
    ['lazienka-umywalka-podwojna', wall('Umywalkowa podwójna 4 szuflady', 1400, [], { ...inside({ kind: 'partition' }, { kind: 'drawers', ...LEFT, count: 2 }, { kind: 'drawers', ...RIGHT, count: 2 }), height: 500, depth: 460, elevation: 350 }), [1200, 1400, 1600]],
    ['lazienka-slupek', wall('Słupek łazienkowy', 400, stack(doors({ shelves: 4 })), { height: 1600, depth: 250, elevation: 300 }), [300, 350, 400, 450]],
    ['lazienka-slupek-wneka', wall('Słupek łazienkowy z wnęką', 400, stack(doors({ height: 650, shelves: 1 }), open(0, 300), doors({ shelves: 1 })), { height: 1600, depth: 300, elevation: 300 }), [300, 350, 400, 450]],
    ['lazienka-lustro', wall('Szafka z lustrem', 600, stack(doors({ shelves: 2 })), { depth: 150, elevation: 1200 }), [400, 500, 600]],
    ['lazienka-lustro-2d', wall('Szafka z lustrem 2 drzwi', 800, stack(doors({ count: 2, shelves: 2 })), { depth: 150, elevation: 1200 }), TWO],
    ['lazienka-wc', wall('Zabudowa nad stelażem WC', 900, stack(doors({ count: 2, shelves: 2 })), { height: 1000, depth: 200, elevation: 1200 }), [600, 800, 900]],
    ['lazienka-kosz', tall('Kosz na pranie wysuwany', 400, stack(pull()), { height: 700, depth: 400, elevation: 80 }), [400, 450, 500]],
    ['lazienka-otwarta', wall('Półki otwarte do łazienki', 300, stack(open(3)), { height: 900, depth: 200, elevation: 1000 }), [200, 300, 400]],
  ]),
  ...group('Salon i sypialnia', [
    ['komoda', base('Komoda 4 szuflady', 900, stack(drawers(4)), { depth: 430, height: 800, elevation: 60, top: 'panel', worktop: false }), DRAWERS],
    ['komoda-podwojna', base('Komoda 2 × 3 szuflady', 1400, [], { ...inside({ kind: 'partition' }, { kind: 'drawers', ...LEFT, count: 3 }, { kind: 'drawers', ...RIGHT, count: 3 }), depth: 430, height: 800, elevation: 60, top: 'panel', worktop: false }), [1200, 1400, 1600]],
    ['komoda-drzwi', base('Komoda szuflady i drzwi', 1200, [], { ...inside({ kind: 'partition' }, { kind: 'drawers', ...LEFT, count: 3 }, { kind: 'shelf', ...RIGHT, count: 1 }, { kind: 'doors', ...RIGHT, hinge: 'right' }), depth: 430, height: 800, elevation: 60, top: 'panel', worktop: false }), [900, 1000, 1200]],
    ['rtv-szuflady', base('Szafka RTV 2 szuflady', 1600, [], { ...inside({ kind: 'partition' }, { kind: 'drawers', ...LEFT }, { kind: 'drawers', ...RIGHT }), depth: 420, height: 380, elevation: 60, top: 'panel', worktop: false }), [1200, 1400, 1600, 1800]],
    ['rtv-wneka', base('Szafka RTV z wnęką na dekoder', 1800, [], { ...inside({ kind: 'partition', count: 2 }, { kind: 'drawers', right: 'przegroda_1' }, { kind: 'drawers', left: 'przegroda_1b' }, { kind: 'shelf', left: 'przegroda_1', right: 'przegroda_1b' }), depth: 420, height: 400, elevation: 60, top: 'panel', worktop: false }), [1500, 1800, 2000]],
    ['rtv-wiszaca', wall('Szafka RTV wisząca z klapami', 1600, [], { ...inside({ kind: 'partition' }, { kind: 'doors', ...LEFT, hinge: 'up' }, { kind: 'doors', ...RIGHT, hinge: 'up' }), depth: 380, height: 350, elevation: 300 }), [1200, 1400, 1600, 1800]],
    ['regal', tall('Regał otwarty', 800, stack(open(5)), { height: 1900, depth: 320, elevation: 0 }), [400, 600, 800], [1200, 1900, 2200]],
    ['regal-drzwi', tall('Regał z szafką na dole', 800, stack(doors({ height: 760, count: 2, shelves: 1 }), open(3)), { height: 2000, depth: 380, elevation: 60 }), TWO.slice(0, 4), [1900, 2000, 2300]],
    ['regal-szuflady', tall('Regał z szufladami na dole', 800, stack(drawers(2, 500), open(4)), { height: 2000, depth: 380, elevation: 60 }), [600, 800, 900], [1900, 2000, 2300]],
    ['regal-kostka', tall('Regał z przegrodą', 1200, [], { ...inside({ kind: 'partition' }, { kind: 'shelf', ...LEFT, count: 4 }, { kind: 'shelf', ...RIGHT, count: 4, gaps: '300; 300; 300; 300' }), height: 1900, depth: 350, elevation: 0 }), [800, 1000, 1200, 1600]],
    ['witryna', tall('Witryna 2 drzwi', 800, stack(doors({ count: 2, shelves: 4 })), { height: 1900, depth: 380, elevation: 60 }), [600, 800, 900], [1400, 1900, 2100]],
    ['salon-kostka', wall('Szafka wisząca kwadratowa', 400, stack(open()), { height: 400, depth: 280, elevation: 1500 }), [300, 350, 400]],
    ['szafka-nocna', base('Szafka nocna 2 szuflady', 450, stack(drawers(2)), { height: 420, depth: 380, elevation: 60, top: 'panel', worktop: false }), [400, 450, 500, 600]],
    ['szafka-nocna-wiszaca', wall('Szafka nocna wisząca', 450, stack(drawers(1)), { height: 200, depth: 350, elevation: 350 }), [400, 450, 500, 600]],
  ]),
  ...group('Biuro i pralnia', [
    ['biuro-kontener', base('Kontener 3 szuflady pod biurko', 420, stack(drawers(3)), { height: 600, depth: 500, elevation: 60, top: 'panel', worktop: false }), [400, 420, 450, 500]],
    ['biuro-blat', extra('Blat biurka', 1400, 18, 650, 730), [1200, 1400, 1600, 1800]],
    ['biuro-noga', extra('Noga biurka', 18, 730, 600, 0)],
    ['biuro-regal', tall('Regał na segregatory', 800, stack(open(4)), { height: 1900, depth: 350, elevation: 0 }), [600, 800, 900], [1200, 1900, 2250]],
    ['biuro-szafa', tall('Szafa na dokumenty', 800, stack(doors({ count: 2, shelves: 4 })), { height: 1900, depth: 420, elevation: 60 }), [800, 900], [1200, 1900, 2250]],
    ['pralnia-podwojna', tall('Pralka i suszarka obok siebie', 1360, [], { ...inside({ kind: 'fixed', gaps: '900' }, { kind: 'partition', bottom: 'wieniec_dolny', top: 'półka_stała_1' }, { kind: 'partition', bottom: 'półka_stała_1', gaps: 'szerokość/2 - 1.5*płyta - 45' }, { kind: 'shelf', bottom: 'półka_stała_1', right: 'przegroda_2', count: 2 }, { kind: 'shelf', bottom: 'półka_stała_1', left: 'przegroda_2', count: 2, gaps: '300; 330' }, { kind: 'doors', bottom: 'półka_stała_1', right: 'przegroda_2', count: 2 }, { kind: 'doors', bottom: 'półka_stała_1', left: 'przegroda_2', count: 2 }), back: false, height: 2300, depth: 620, elevation: 0 }), [1340, 1360, 1400], [2020, 2300, 2400]],
  ]),
  ...group('Dodatki', [
    ['bok-ozdobny', extra('Bok ozdobny', 18, 820, 580, 0, true)],
    ['bok-slupka', extra('Bok ozdobny do słupka', 18, 2120, 580, 0)],
    ['bok-gorny', extra('Bok ozdobny do górnej', 18, 720, 320, 1400)],
    ['polka', extra('Półka ścienna', 800, 18, 250, 1500), [600, 800, 1000, 1200]],
    ['listwa', extra('Listwa dekoracyjna', 2400, 100, 18, 900)],
    ['blenda', extra('Blenda maskująca', 60, 720, 18, 100, true)],
    ['blenda-gorna', extra('Blenda do górnych', 50, 720, 18, 1400)],
    ['blenda-slupek', extra('Blenda do słupka', 50, 2020, 18, 100)],
    ['blenda-sufit', extra('Blenda pod sufit', 2400, 100, 18, 2120), [1200, 2400]],
    ['wieniec-gorny', extra('Wieniec nad szafkami', 2400, 18, 330, 2120), [1200, 2400]],
  ]),
]

/** Ile gotowych wymiarów daje biblioteka, licząc proponowane szerokości i wysokości. */
export const VARIANTS = LIBRARY.reduce((total, { widths, heights }) => total + (widths?.length ?? 1) * (heights?.length ?? 1), 0)

/** Szablony, które potrafi rozpoznać odczyt rysunku; pełna lista tylko by go myliła. */
export const CORE_KEYS = [
  'dolna-1d', 'dolna-2d', 'dolna-szuflady', 'dolna-szuflada-drzwi', 'dolna-zlew', 'dolna-piekarnik', 'dolna-narozna', 'dolna-narozna-prawa', 'dolna-otwarta', 'dolna-cargo', 'front-zmywarka', 'gorna-1d', 'gorna-2d', 'gorna-klapa', 'gorna-2-klapy', 'gorna-otwarta', 'gorna-okap', 'gorna-narozna', 'gorna-mikrofala',
  'slupek-polki', 'slupek-cargo', 'slupek-piekarnik', 'slupek-piekarnik-mikrofala', 'slupek-lodowka', 'slupek-lodowka-fronty', 'slupek-pralka', 'slupek-pralka-drzwi', 'slupek-pralka-suszarka', 'szafa-drazek', 'szafa-polki', 'szafa-szuflady', 'szafa-podzial', 'szafa-3d', 'garderoba-drazek', 'regal', 'regal-drzwi', 'komoda', 'rtv-szuflady',
  'lazienka-szuflada', 'lazienka-2-szuflady', 'lazienka-umywalka-2d', 'lazienka-slupek', 'lazienka-lustro', 'przedpokoj-buty', 'przedpokoj-siedzisko-szuflada', 'bok-ozdobny', 'polka', 'listwa', 'blenda',
]

export const TEMPLATE_KEYS = LIBRARY.map(({ key }) => key)
export const template = (key: string): Template | undefined => LIBRARY.find((item) => item.key === key)
