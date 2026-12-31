import type { CabinetShape, Section } from './types'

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

export type Template = { key: string; group: string; shape: CabinetShape }

export const LIBRARY: Template[] = [
  { key: 'dolna-1d', group: 'Dolne', shape: base('Dolna 1 drzwi', 450, stack(section('doors', { shelves: 1 }))) },
  { key: 'dolna-2d', group: 'Dolne', shape: base('Dolna 2 drzwi', 800, stack(section('doors', { count: 2, shelves: 1 }))) },
  { key: 'dolna-szuflady', group: 'Dolne', shape: base('Dolna 3 szuflady', 600, stack(section('drawers'))) },
  { key: 'dolna-szuflada-drzwi', group: 'Dolne', shape: base('Dolna szuflada i drzwi', 500, stack(section('doors', { shelves: 1 }), section('drawers', { count: 1, height: 160 }))) },
  { key: 'dolna-zlew', group: 'Dolne', shape: base('Zlewozmywakowa', 800, stack(section('doors', { count: 2 })), { back: false }) },
  { key: 'dolna-piekarnik', group: 'Dolne', shape: base('Pod piekarnik', 600, stack(section('drawers', { count: 1 }), section('niche', { height: 595 })), { back: false }) },
  { key: 'dolna-narozna', group: 'Dolne', shape: base('Narożna ślepa', 1100, stack(section('doors')), { blind: 600 }) },
  { key: 'dolna-otwarta', group: 'Dolne', shape: base('Dolna otwarta', 300, stack(section('open', { shelves: 2 })), { top: 'panel' }) },
  { key: 'front-zmywarka', group: 'Dolne', shape: base('Zmywarka do zabudowy', 600, stack(section('doors')), { kind: 'front', back: false }) },
  { key: 'gorna-1d', group: 'Górne', shape: wall('Górna 1 drzwi', 450, stack(section('doors', { shelves: 2 }))) },
  { key: 'gorna-2d', group: 'Górne', shape: wall('Górna 2 drzwi', 800, stack(section('doors', { count: 2, shelves: 2 }))) },
  { key: 'gorna-otwarta', group: 'Górne', shape: wall('Górna otwarta', 400, stack(section('open', { shelves: 2 }))) },
  { key: 'gorna-okap', group: 'Górne', shape: wall('Nad okap', 600, stack(section('doors')), { height: 400, elevation: 1720 }) },
  { key: 'gorna-narozna', group: 'Górne', shape: wall('Górna narożna ślepa', 700, stack(section('doors', { shelves: 2 })), { blind: 330 }) },
  { key: 'slupek-polki', group: 'Słupki', shape: tall('Słupek z półkami', 600, stack(section('doors', { height: 1000, shelves: 2 }), section('doors', { shelves: 2 }))) },
  { key: 'slupek-piekarnik', group: 'Słupki', shape: tall('Słupek na piekarnik', 600, stack(section('drawers', { count: 2, height: 600 }), section('niche', { height: 595 }), section('doors', { shelves: 1 }))) },
  { key: 'slupek-lodowka', group: 'Słupki', shape: tall('Obudowa lodówki', 600, stack(section('niche', { height: 1780 }), section('doors')), { back: false, height: 2220 }) },
  { key: 'slupek-pralka', group: 'Słupki', shape: tall('Zabudowa pralki', 660, stack(section('niche', { height: 900 }), section('doors', { count: 2, shelves: 3 })), { back: false, height: 2300, depth: 600, elevation: 0 }) },
  { key: 'slupek-pralka-drzwi', group: 'Słupki', shape: tall('Pralka za drzwiami', 700, stack(section('niche', { height: 900 }), section('doors', { count: 2, shelves: 3, cover: true })), { back: false, height: 2300, depth: 600, elevation: 0 }) },
  { key: 'szafa-drazek', group: 'Szafy', shape: tall('Szafa z drążkiem', 900, stack(section('doors', { count: 2, shelves: 1, rail: true })), { height: 2300, depth: 580, elevation: 80 }) },
  { key: 'szafa-polki', group: 'Szafy', shape: tall('Szafa z półkami', 500, stack(section('doors', { shelves: 5 })), { height: 2300, depth: 580, elevation: 80 }) },
  { key: 'szafa-szuflady', group: 'Szafy', shape: tall('Szafa z szufladami i drążkiem', 900, stack(section('drawers', { count: 3, height: 660 }), section('doors', { count: 2, rail: true })), { height: 2300, depth: 580, elevation: 80 }) },
  { key: 'regal', group: 'Szafy', shape: tall('Regał otwarty', 800, stack(section('open', { shelves: 5 })), { height: 1900, depth: 320, elevation: 0 }) },
  { key: 'komoda', group: 'Szafy', shape: base('Komoda 4 szuflady', 900, stack(section('drawers', { count: 4 })), { depth: 430, height: 800, elevation: 60, top: 'panel', worktop: false }) },
  { key: 'lazienka-szuflada', group: 'Łazienka', shape: wall('Szuflada podwieszana', 600, stack(section('drawers', { count: 1 })), { height: 180, depth: 400, elevation: 295 }) },
  { key: 'lazienka-slupek', group: 'Łazienka', shape: wall('Słupek łazienkowy', 400, stack(section('doors', { shelves: 4 })), { height: 1600, depth: 250, elevation: 300 }) },
  { key: 'bok-ozdobny', group: 'Dodatki', shape: { ...common, name: 'Bok ozdobny', kind: 'panel', width: 18, height: 820, depth: 580, elevation: 0, sections: [], top: 'panel', back: false, worktop: true } },
  { key: 'polka', group: 'Dodatki', shape: { ...common, name: 'Półka ścienna', kind: 'panel', width: 800, height: 18, depth: 250, elevation: 1500, sections: [], top: 'panel', back: false, worktop: false } },
  { key: 'listwa', group: 'Dodatki', shape: { ...common, name: 'Listwa dekoracyjna', kind: 'panel', width: 2400, height: 100, depth: 18, elevation: 900, sections: [], top: 'panel', back: false, worktop: false } },
  { key: 'blenda', group: 'Dodatki', shape: { ...common, name: 'Blenda maskująca', kind: 'panel', width: 60, height: 720, depth: 18, elevation: 100, sections: [], top: 'panel', back: false, worktop: true } },
]

export const TEMPLATE_KEYS = LIBRARY.map(({ key }) => key)
export const template = (key: string): Template | undefined => LIBRARY.find((item) => item.key === key)
