import { board } from './catalog'
import { evaluate, norm } from './formula'
import type { Addition, Cabinet, CabinetShape, Catalog, Design, HardwareKey, Hinge, Section, Side } from './types'

/**
 * Z opisu szafki powstają formatki z położeniem, okleiną i wierceniami oraz okucia.
 *
 * Układ szafki: x w prawo, y w górę od dołu korpusu, z od ściany do przodu; początek w lewym dolnym tylnym rogu.
 * Widok 3D, rozpiska i pliki maszynowe korzystają z tych samych paneli, więc nie mogą się rozjechać.
 */

export type Vec = readonly [number, number, number]
export type PanelRole = 'side' | 'partition' | 'horizontal' | 'shelf' | 'stretcher' | 'back' | 'front' | 'blind' | 'drawer' | 'drawerBottom' | 'panel'

/** Otwór w układzie szafki: punkt wejścia wiertła, kierunek wiercenia i głębokość. */
export type Drill = { at: Vec; dir: Vec; diameter: number; depth: number; through: boolean; /** Element, do którego prowadzi otwór: gdy zniknie, znika i otwór. */ mate?: string }

/** Okleina na czterech krawędziach formatki, nazwana od strony długości (X) i szerokości (Y) na maszynie. */
export type Edging = { x0: string | null; x1: string | null; y0: string | null; y1: string | null }

export type Panel = {
  id: string
  /** Stały identyfikator w szafce: po nim poznajemy zmiany naniesione na element. */
  key: string
  /** Nazwa w formułach; pusta przy elementach, do których nie można się odwołać. */
  code: string
  /** Dodany element, z którego powstała formatka. */
  addition: string | null
  name: string
  role: PanelRole
  materialId: string
  /** Lewy dolny tylny róg i wymiary w układzie szafki. */
  position: Vec
  size: Vec
  length: number
  width: number
  thickness: number
  /** Kierunek długości i strona, od której wiercimy (góra formatki na maszynie). */
  along: Vec
  face: Vec
  edging: Edging
  drills: Drill[]
}

export type Hardware = Partial<Record<HardwareKey, number>>
/** Drążek i inne części, które widać, ale nie są formatką. */
export type Fitting = { position: Vec; size: Vec }
export type Built = {
  panels: Panel[]
  /** Elementy ukryte przez użytkownika: widać je w drzewie, ale nie idą do produkcji. */
  hidden: Panel[]
  hardware: Hardware
  drawers: number
  fittings: Fitting[]
  issues: string[]
  /** Zakłócone dodatki: identyfikator elementu i powód. */
  faults: Record<string, string>
}

const NONE: Edging = { x0: null, x1: null, y0: null, y1: null }
const X: Vec = [1, 0, 0]
const Y: Vec = [0, 1, 0]
const Z: Vec = [0, 0, 1]
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const flip = (v: Vec): Vec => [v[0] ? -v[0] : 0, v[1] ? -v[1] : 0, v[2] ? -v[2] : 0]
const round = (value: number): number => Math.round(value * 10) / 10

/** Oś leżąca na maszynie w poprzek formatki — prawoskrętnie do długości i strony wiercenia. */
export const acrossOf = (panel: Pick<Panel, 'along' | 'face'>): Vec => cross(panel.face, panel.along)

export const SIDE_VECTORS: Record<Side, Vec> = { front: Z, back: flip(Z), left: flip(X), right: X, top: Y, bottom: flip(Y) }
/** Strona formatki na maszynie (x0…y1), która w szafce wypada we wskazanym kierunku; `null`, gdy to płaszczyzna. */
export function edgeAt(panel: Pick<Panel, 'along' | 'face'>, side: Side): keyof Edging | null {
  const vector = SIDE_VECTORS[side]
  const x = dot(vector, panel.along)
  if (x !== 0) return x > 0 ? 'x1' : 'x0'
  const y = dot(vector, acrossOf(panel))
  return y === 0 ? null : y > 0 ? 'y1' : 'y0'
}

const SYSTEM_LINE = 37
const STRETCHER = 100
export const SLIDE_LENGTHS = [250, 300, 350, 400, 450, 500, 550, 600]

type Span = { section: Section; from: number; to: number; open: [number, number]; /** Granice frontu; niżej niż sekcja, gdy drzwi zasłaniają też wnękę pod spodem. */ front: [number, number] }

/** Drzwi mogą zasłonić tylko to, co samo nie ma frontu. */
export const canCover = (sections: Section[], index: number): boolean => sections[index]?.kind === 'doors' && ['niche', 'open'].includes(sections[index - 1]?.kind ?? '')

/** Rozkład sekcji od dołu do góry: granice frontów i światło każdej sekcji. */
export function layoutSections(shape: Pick<CabinetShape, 'height' | 'sections'>, thickness: number): { spans: Span[]; dividers: number[]; problem: string | null } {
  const { height, sections } = shape
  if (sections.length === 0) return { spans: [], dividers: [], problem: null }
  const last = sections.length - 1
  // Wnęka ma mieć podane światło, więc przy dnie i górze dochodzi grubość wieńca.
  const wanted = sections.map((section, index) =>
    section.height === null ? null : section.height + (section.kind === 'niche' ? (index === 0 ? thickness : 0) + (index === last ? thickness : 0) : 0),
  )
  if (!wanted.includes(null)) {
    // Zawsze coś musi dopełnić wysokość: najwyższa sekcja, która nie jest wnęką.
    let flexible = last
    while (flexible > 0 && sections[flexible]!.kind === 'niche') flexible -= 1
    if (sections[flexible]!.kind === 'niche') flexible = last
    wanted[flexible] = null
  }
  const free = height - wanted.reduce<number>((total, value) => total + (value ?? 0), 0)
  const auto = free / wanted.filter((value) => value === null).length
  const problem = auto < 60 ? 'Sekcje nie mieszczą się w wysokości szafki.' : null
  const bounds = [0]
  for (const value of wanted) bounds.push(bounds[bounds.length - 1]! + (problem ? height / sections.length : (value ?? auto)))
  bounds[bounds.length - 1] = height

  const half = thickness / 2
  const dividers: number[] = []
  const edges = sections.map((_, index): [number, number] => [index === 0 ? thickness : bounds[index]!, index === last ? height - thickness : bounds[index + 1]!])
  for (let index = 0; index < last; index += 1) {
    const kinds = [sections[index]!.kind, sections[index + 1]!.kind]
    if (kinds.includes('doors') && kinds.includes('drawers')) continue
    const line = bounds[index + 1]!
    // Półka stała nigdy nie zabiera światła wnęce.
    const bottom = kinds[0] === 'niche' ? line : kinds[1] === 'niche' ? line - thickness : line - half
    dividers.push(bottom)
    edges[index]![1] = bottom
    edges[index + 1]![0] = bottom + thickness
  }
  const spans = sections.map((section, index): Span => {
    const from = bounds[index]!
    const to = bounds[index + 1]!
    return { section, from, to, open: edges[index]!, front: [section.cover && canCover(sections, index) ? bounds[index - 1]! : from, to] }
  })
  return { spans, dividers, problem }
}

export const hingeCount = (height: number): number => (height <= 900 ? 2 : height <= 1600 ? 3 : height <= 2000 ? 4 : 5)
const hingeHeights = (height: number): number[] => {
  const count = hingeCount(height)
  const margin = Math.min(100, height / 4)
  return Array.from({ length: count }, (_, index) => margin + (index * (height - 2 * margin)) / (count - 1))
}

/** Rozkłada kilka elementów o grubości `thickness` w świetle `total`. Zwraca początki elementów albo `null`, gdy się nie mieszczą. */
export function spread(total: number, thickness: number, count: number, gaps: number[]): number[] | null {
  const given = gaps.slice(0, count)
  const rest = (total - count * thickness - given.reduce((sum, gap) => sum + gap, 0)) / (count + 1 - given.length)
  if (rest < 0 || given.some((gap) => gap < 0)) return null
  let at = 0
  return Array.from({ length: count }, (_, index) => {
    at += given[index] ?? rest
    const start = at
    at += thickness
    return round(start)
  })
}

const LETTERS = 'bcdefghijklm'
/** Kolejne sztuki jednego dodatku: „półka_1”, „półka_1b”, „półka_1c”. */
export const itemCode = (code: string, index: number): string => (index === 0 ? code : `${code}${LETTERS[index - 1]}`)

const ADDED_NAMES: Record<Addition['kind'], string> = { partition: 'Przegroda', fixed: 'Półka stała', shelf: 'Półka', doors: 'Drzwi', drawers: 'Szuflady', rail: 'Drążek', board: 'Formatka' }
export const additionName = (addition: Pick<Addition, 'kind' | 'name'>): string => addition.name || ADDED_NAMES[addition.kind]
/** Elementy, które dzielą szafkę i do których można coś przymocować. */
export const isStructure = ({ role }: Pick<Panel, 'role'>): boolean => ['side', 'partition', 'horizontal', 'stretcher', 'panel'].includes(role)

const slug = (value: string): string => norm(value).replace(/[^a-z0-9]+/g, '_')
const TOP_CODES = ['wieniec_gorny', 'trawers_przedni']

export function buildCabinet(cabinet: Pick<Cabinet, 'id'> & CabinetShape, design: Pick<Design, 'materials' | 'handles' | 'joint'>, catalog: Catalog): Built {
  const { width: W, height: H, depth: D } = cabinet
  const { materials } = design
  const { rules } = catalog
  const carcass = board(catalog, cabinet.carcass ?? materials.carcass)
  const front = board(catalog, cabinet.front ?? materials.front)
  const backBoard = board(catalog, materials.back, 'back')
  const T = carcass.thickness
  const F = front.thickness
  let panels: Panel[] = []
  /** Okucia razem z elementami, bez których nie są potrzebne. */
  let ledger: Array<{ key: HardwareKey; count: number; owners: string[] }> = []
  const fittings: Fitting[] = []
  const issues: string[] = []
  const faults: Record<string, string> = {}
  let drawers = 0
  let scope = ''
  let origin: string | null = null
  const used = new Map<string, number>()
  const need = (key: HardwareKey, count: number, ...owners: Panel[]) => {
    if (count > 0) ledger.push({ key, count, owners: owners.map((owner) => owner.key) })
  }

  const add = (data: { name: string; role: PanelRole; position: Vec; size: Vec; along: Vec; face: Vec; materialId?: string; edging?: Partial<Edging>; code?: string }): Panel => {
    const position = data.position.map(round) as unknown as Vec
    const size = data.size.map(round) as unknown as Vec
    const measure = (axis: Vec) => Math.abs(dot(size, axis))
    const base = `${scope}${slug(data.name)}`
    const repeat = (used.get(base) ?? 0) + 1
    used.set(base, repeat)
    const panel: Panel = {
      id: `${cabinet.id}:${panels.length}`,
      key: scope ? `${base}:${repeat}` : base,
      code: '',
      addition: origin,
      materialId: carcass.id,
      ...data,
      position,
      size,
      length: measure(data.along),
      width: measure(cross(data.face, data.along)),
      thickness: measure(data.face),
      edging: { ...NONE, ...data.edging },
      drills: [],
    }
    if (panel.length <= 0 || panel.width <= 0) issues.push(`Element „${panel.name}” nie mieści się w podanych wymiarach.`)
    else panels.push(panel)
    return panel
  }

  /** Okleja krawędzie po ich stronie w szafce, np. „przód”, niezależnie od ułożenia na maszynie. */
  const band = (panel: Panel, edge: string, ...sides: Vec[]) => {
    const across = acrossOf(panel)
    for (const side of sides) {
      const alongX = dot(side, panel.along)
      if (alongX !== 0) panel.edging[alongX > 0 ? 'x1' : 'x0'] = edge
      else panel.edging[dot(side, across) > 0 ? 'y1' : 'y0'] = edge
    }
  }

  /** Front o module w × h; `z` to tył frontu. */
  const addFront = (name: string, role: PanelRole, x: number, y: number, w: number, h: number, z = D, sheet = front): Panel => {
    const gap = rules.gap
    const panel = add({ name, role, materialId: sheet.id, position: [x + gap / 2, y + gap / 2, z], size: [w - gap, h - gap, sheet.thickness], along: Y, face: [0, 0, -1] })
    if (!sheet.ordered) band(panel, materials.frontEdge, X, flip(X), Y, flip(Y))
    return panel
  }

  /** Uchwyt: dwa otwory na wylot; pionowo przy drzwiach, poziomo przy szufladach. */
  const addHandle = (panel: Panel, x: number, y: number, vertical: boolean) => {
    if (!design.handles) return
    need('handle', 1, panel)
    const half = rules.handleSpacing / 2
    for (const shift of half > 0 ? [-half, half] : [0]) {
      const at: Vec = [round(vertical ? x : x + shift), round(vertical ? y + shift : y), panel.position[2]]
      panel.drills.push({ at, dir: [0, 0, 1], diameter: 5, depth: panel.thickness, through: true })
    }
  }

  /** Gotowy system szuflad: boki kupuje się z prowadnicami, a z płyty 16 mm powstają dno i tył. */
  const drawerBox = (floor: number, roof: number, slide: number, x0: number, light: number, ahead: number) => {
    const { name, bottom, back, length, backs } = catalog.drawer
    const sheet = catalog.boards.find((item) => item.use === 'board' && item.thickness === 16 && !item.ordered)
    if (!sheet) return void issues.push('Szuflady systemowe potrzebują w cenniku płyty o grubości 16 mm.')
    if (bottom === null || back === null || length === null || backs.length === 0) return void issues.push(`Uzupełnij w cenniku wymiary systemu „${name}” z karty producenta. Bez nich brakuje den i tyłów szuflad.`)
    const room = roof - floor - sheet.thickness
    const height = Math.max(...backs.filter((value) => value <= room))
    if (!Number.isFinite(height)) return void issues.push(`Szuflady są za niskie na system „${name}” — zmniejsz ich liczbę.`)
    const base = light - bottom
    const rear = light - back
    if (base < 100 || rear < 100) return void issues.push(`Szafka jest za wąska na system „${name}”.`)
    add({ name: 'Dno szuflady', role: 'drawerBottom', materialId: sheet.id, position: [x0 + bottom / 2, floor, ahead - slide], size: [base, sheet.thickness, slide - length], along: X, face: Y })
    add({ name: 'Tył szuflady', role: 'drawer', materialId: sheet.id, position: [x0 + back / 2, floor + sheet.thickness, ahead - slide], size: [rear, height, sheet.thickness], along: X, face: [0, 0, 1] })
  }

  /** Naniesione zmiany, ukryte elementy i okucia, które po nich zostają. */
  const finish = (): Built => {
    const hiddenKeys = new Set<string>()
    for (const edit of cabinet.edits) {
      const panel = panels.find(({ key }) => key === edit.key)
      if (!panel) continue
      if (edit.hidden) hiddenKeys.add(panel.key)
      if (edit.name) panel.name = edit.name
      if (edit.material) {
        const other = catalog.boards.find(({ id }) => id === edit.material)
        if (other?.thickness === panel.thickness) panel.materialId = other.id
        else if (other) issues.push(`„${panel.name}”: płyta „${other.name}” ma inną grubość niż element, więc została poprzednia.`)
        if (other?.ordered && panel.materialId === other.id) panel.edging = { ...NONE }
      }
      for (const [side, edge] of Object.entries(edit.edging) as Array<[Side, string | null]>) {
        const at = edgeAt(panel, side)
        if (at) panel.edging[at] = edge
      }
    }
    for (const panel of panels) {
      panel.drills = panel.drills.filter(({ mate }) => !mate || !hiddenKeys.has(mate))
      settle(panel, issues)
      panel.drills = panel.drills.map(({ mate: _mate, ...drill }) => drill)
    }
    const hardware: Hardware = {}
    for (const { key, count, owners } of ledger) if (!owners.some((owner) => hiddenKeys.has(owner))) hardware[key] = round((hardware[key] ?? 0) + count)
    return { panels: panels.filter(({ key }) => !hiddenKeys.has(key)), hidden: panels.filter(({ key }) => hiddenKeys.has(key)), hardware, drawers, fittings, issues: [...new Set(issues)], faults }
  }

  if (cabinet.kind === 'panel') {
    // Najcieńszy wymiar mówi, jak stoi płyta: bok, półka albo pas w płaszczyźnie frontów.
    const flat = H < W && H < D
    const upright = !flat && W <= D
    const thickness = flat ? H : upright ? W : D
    if (Math.abs(thickness - F) > 0.01) issues.push(`Grubość elementu (${thickness} mm) jest inna niż płyty „${front.name}” (${F} mm).`)
    const panel = flat
      ? add({ name: cabinet.name, role: 'panel', materialId: front.id, position: [0, 0, 0], size: [W, F, D], along: X, face: Y })
      : upright
      ? add({ name: cabinet.name, role: 'panel', materialId: front.id, position: [0, 0, 0], size: [F, H, D], along: Y, face: X })
      : add({ name: cabinet.name, role: 'panel', materialId: front.id, position: [0, 0, 0], size: [W, H, F], along: H < 300 && W > H ? X : Y, face: [0, 0, -1] })
    // Klucz nie zależy od nazwy, bo nazwę można zmienić.
    panel.key = 'formatka'
    if (!front.ordered) band(panel, materials.frontEdge, ...(flat ? [X, flip(X), Z] : [Y, flip(Y), ...(upright ? [Z] : [X, flip(X)])]))
    return finish()
  }

  if (cabinet.kind === 'front') {
    const panel = addFront('Front', 'front', 0, 0, W, H)
    addHandle(panel, W / 2, H - 60, false)
    return finish()
  }

  // ─── Korpus ────────────────────────────────────────────────────────────────
  const B = cabinet.back ? backBoard.thickness : 0
  const inner = W - 2 * T
  const deep = D - B
  const { edge } = materials
  const left = add({ name: 'Bok lewy', code: 'bok_lewy', role: 'side', position: [0, 0, B], size: [T, H, deep], along: Y, face: X })
  const right = add({ name: 'Bok prawy', code: 'bok_prawy', role: 'side', position: [W - T, 0, B], size: [T, H, deep], along: Y, face: flip(X) })
  for (const side of [left, right]) band(side, edge, Z, ...(cabinet.kind === 'wall' ? [flip(Y)] : []))

  /** Łączy koniec elementu z tym, czego dotyka: konfirmat na wylot albo kołek. `out` wskazuje od elementu do sąsiada. */
  const fasten = (panel: Panel, host: Panel, out: Vec, plane: number, middle: number, from: number, run: number, count: number) => {
    const confirmat = design.joint === 'confirmat'
    const inset = Math.min(SYSTEM_LINE, run / 4)
    for (let index = 0; index < count; index += 1) {
      const z = round(from + inset + (count === 1 ? 0 : (index * (run - 2 * inset)) / (count - 1)))
      const at: Vec = out[0] ? [plane, middle, z] : [middle, plane, z]
      host.drills.push({ at, dir: out, diameter: confirmat ? 7 : 8, depth: confirmat ? host.thickness : 13, through: confirmat, mate: panel.key })
      panel.drills.push({ at, dir: flip(out), diameter: confirmat ? 5 : 8, depth: confirmat ? 50 : 24, through: false, mate: host.key })
    }
    need(confirmat ? 'confirmat' : 'dowel', count, panel, host)
  }
  const across = (name: string, role: PanelRole, y: number, z: number, run: number, joints: number, code = ''): Panel => {
    const panel = add({ name, code, role, position: [T, y, z], size: [inner, T, run], along: X, face: Y })
    band(panel, edge, Z)
    const middle = round(panel.position[1] + T / 2)
    fasten(panel, left, flip(X), T, middle, panel.position[2], panel.size[2], joints)
    fasten(panel, right, X, W - T, middle, panel.position[2], panel.size[2], joints)
    return panel
  }

  const joints = deep > 400 ? 3 : 2
  across('Wieniec dolny', 'horizontal', 0, B, deep, joints, 'wieniec_dolny')
  let roof: Panel
  if (cabinet.top === 'panel') roof = across('Wieniec górny', 'horizontal', H - T, B, deep, joints, 'wieniec_górny')
  else {
    roof = across('Trawers przedni', 'stretcher', H - T, D - STRETCHER, STRETCHER, 2, 'trawers_przedni')
    across('Trawers tylny', 'stretcher', H - T, B, STRETCHER, 2, 'trawers_tylny')
  }
  if (cabinet.back) {
    const back = add({ name: 'Plecy', code: 'plecy', role: 'back', materialId: backBoard.id, position: [1, 1, 0], size: [W - 2, H - 2, B], along: Y, face: [0, 0, -1] })
    if (back.width > backBoard.sheetWidth) issues.push('Plecy są szersze niż arkusz — podziel szafkę.')
  }

  const { spans, dividers, problem } = layoutSections(cabinet, T)
  if (problem) issues.push(problem)
  scope = 'podzial:'
  const shelves = dividers.map((y) => across('Półka stała', 'horizontal', y, B, deep, joints))

  // ─── Fronty, półki i szuflady ─────────────────────────────────────────────
  const blind = Math.min(cabinet.blind, W - 100)
  const x0 = cabinet.blindSide === 'left' ? blind : 0
  const x1 = cabinet.blindSide === 'right' ? W - blind : W
  scope = ''
  if (blind > 0) addFront('Blenda narożna', 'blind', cabinet.blindSide === 'left' ? 0 : W - blind, 0, blind, H)

  type Pin = { side: Panel; at: Vec; dir: Vec; shelf: Panel; main: boolean }
  const pins: Pin[] = []
  /** Półka na podpórkach między dwoma bokami; trzy wysokości otworów co 32 mm. */
  const shelfBetween = (host: [Panel | null, Panel | null], from: number, to: number, y: number, open: [number, number], setback: number, sheet = carcass) => {
    const shelf = add({ name: 'Półka', role: 'shelf', materialId: sheet.id, position: [from + 1, y, B], size: [to - from - 2, sheet.thickness, deep - setback], along: X, face: Y })
    need('shelfPin', 4, shelf)
    for (const shift of [-32, 0, 32]) {
      const height = round(y + shift)
      if (height < open[0] + 20 || height > open[1] - 20) continue
      for (const depth of [B + SYSTEM_LINE, D - SYSTEM_LINE - Math.max(20, setback)]) {
        for (const [side, at, dir] of [[host[0], from, flip(X)], [host[1], to, X]] as const) if (side) pins.push({ side, at: [at, height, depth], dir, shelf, main: shift === 0 })
      }
    }
    if (to - from > 900) issues.push(`Półka o długości ${Math.round(to - from)} mm może się ugiąć — rozważ podział szafki.`)
    return shelf
  }

  type Opening = { from: number; to: number; low: number; high: number; host: [Panel | null, Panel | null]; /** Element nad frontem, do którego mocuje się klapę. */ roof: Panel | null; z: number; sheet: typeof front }
  const doorsIn = ({ from, to, low, high, host, roof, z, sheet }: Opening, count: number, hinged: Hinge, lines: (side: Panel) => number[]) => {
    if (hinged === 'up') {
      const flap = addFront('Klapa', 'front', from, low, to - from, high - low, z, sheet)
      need('lift', 1, flap)
      addHandle(flap, flap.position[0] + flap.size[0] / 2, flap.position[1] + Math.min(40, flap.size[1] / 2), false)
      if (to - from > 1200) issues.push(`Klapa ma ${Math.round(to - from)} mm szerokości — zalecane jest najwyżej 1200 mm.`)
      if (!roof) return void issues.push('Klapa nie ma nad sobą wieńca ani półki stałej, do których można przykręcić zawiasy.')
      const amount = to - from > 900 ? 3 : 2
      const margin = Math.min(110, flap.size[0] / 4)
      const ahead = Math.min(z, roof.position[2] + roof.size[2])
      for (let index = 0; index < amount; index += 1) {
        const x = round(flap.position[0] + margin + (index * (flap.size[0] - 2 * margin)) / (amount - 1))
        need('hinge', 1, flap)
        flap.drills.push({ at: [x, round(flap.position[1] + flap.size[1] - 22.5), z], dir: [0, 0, 1], diameter: 35, depth: 13, through: false })
        for (const shift of [-16, 16]) roof.drills.push({ at: [round(x + shift), roof.position[1], ahead - SYSTEM_LINE], dir: Y, diameter: 5, depth: 12, through: false, mate: flap.key })
      }
      return
    }
    if (hinged === 'none') {
      const face = addFront('Front wysuwany', 'front', from, low, to - from, high - low, z, sheet)
      need('pullout', 1, face)
      const reach = Math.min(rules.handleSpacing / 2 + 50, face.size[1] / 2)
      const top = face.position[1] + face.size[1]
      const upright = to - from < 300
      addHandle(face, face.position[0] + face.size[0] / 2, cabinet.kind === 'tall' && high - low > 1200 ? Math.min(1000, top - reach) : top - (upright ? reach : Math.min(60, face.size[1] / 2)), upright)
      return
    }
    const wing = (to - from) / count
    const height = high - low
    if (wing > 600) issues.push(`Drzwi mają ${Math.round(wing)} mm szerokości — zalecane jest najwyżej 600 mm.`)
    if (count > 2) issues.push('Więcej niż dwa skrzydła wymagają przegrody pionowej — dodaj przegrodę albo wstaw dwie szafki obok siebie.')
    for (let index = 0; index < count; index += 1) {
      const hinge = count === 1 ? hinged : index === 0 ? 'left' : 'right'
      const door = addFront('Drzwi', 'front', from + index * wing, low, wing, height, z, sheet)
      const hingeX = hinge === 'left' ? door.position[0] + 22.5 : door.position[0] + door.size[0] - 22.5
      const side = host[hinge === 'left' ? 0 : 1]
      if (!side) issues.push('Drzwi nie mają boku, do którego można przykręcić zawiasy.')
      const taken = side ? lines(side) : []
      for (const offset of hingeHeights(door.size[1])) {
        // Prowadnik zawiasu nie może wypaść na półce stałej, więc odsuwamy go w bliższą stronę.
        let y = round(door.position[1] + offset)
        const shelf = taken.find((line) => Math.abs(line - y) < 50)
        if (shelf !== undefined) y = round(shelf + (y < shelf ? -50 : 50))
        need('hinge', 1, door)
        door.drills.push({ at: [round(hingeX), y, z], dir: [0, 0, 1], diameter: 35, depth: 13, through: false })
        if (!side) continue
        const ahead = Math.min(z, side.position[2] + side.size[2])
        for (const shift of [-16, 16]) {
          side.drills.push({ at: [hinge === 'left' ? round(side.position[0] + side.size[0]) : side.position[0], round(y + shift), ahead - SYSTEM_LINE], dir: hinge === 'left' ? flip(X) : X, diameter: 5, depth: 12, through: false, mate: door.key })
        }
      }
      const reach = Math.min(rules.handleSpacing / 2 + 50, door.size[1] / 2)
      const handleY = cabinet.kind === 'wall' ? door.position[1] + reach : cabinet.elevation + low > 1200 ? door.position[1] + reach : cabinet.kind === 'tall' && height > 1200 ? Math.min(1000, door.position[1] + door.size[1] - reach) : door.position[1] + door.size[1] - reach
      addHandle(door, hinge === 'left' ? door.position[0] + door.size[0] - 40 : door.position[0] + 40, handleY, true)
    }
  }

  /** `clear` to światło korpusu: w poziomie i w pionie. `heights` to moduły frontów od dołu. */
  const drawersIn = ({ from, to, low, z, sheet }: Opening, heights: number[], clear: { x: [number, number]; y: [number, number] }) => {
    const slide = SLIDE_LENGTHS.filter((length) => length <= deep - 10 - (D - z)).pop()
    if (!slide) issues.push(`Szafka jest za płytka na szuflady (najkrótsza prowadnica ma ${SLIDE_LENGTHS[0]} mm).`)
    const light = clear.x[1] - clear.x[0]
    let y = low
    for (const each of heights) {
      const bottom = y
      y += each
      const face = addFront('Front szuflady', 'front', from, bottom, to - from, each, z, sheet)
      addHandle(face, face.position[0] + face.size[0] / 2, face.position[1] + face.size[1] / 2, false)
      if (!slide) continue
      drawers += 1
      need('slide', 1)
      const floor = Math.max(bottom, clear.y[0]) + 12
      const roof = Math.min(bottom + each, clear.y[1]) - 10
      if (catalog.drawer.kind === 'box') {
        drawerBox(floor, roof, slide, clear.x[0], light, z)
        continue
      }
      // Skrzynia z płyty korpusu: boki między frontem a plecami, dno HDF od spodu.
      const boxHeight = Math.min(200, Math.floor(roof - floor - backBoard.thickness))
      const outer = light - rules.drawerClearance
      const boxX = clear.x[0] + rules.drawerClearance / 2
      const boxZ = z - slide
      if (boxHeight < 45) {
        issues.push('Szuflady są za niskie na skrzynię — zmniejsz ich liczbę.')
        continue
      }
      const base = floor + backBoard.thickness
      const boxSide = (name: string, x: number, inward: Vec) => band(add({ name, role: 'drawer', position: [x, base, boxZ], size: [T, boxHeight, slide], along: [0, 0, 1], face: inward }), edge, Y)
      boxSide('Bok szuflady lewy', boxX, X)
      boxSide('Bok szuflady prawy', boxX + outer - T, flip(X))
      for (const [name, depth, face] of [['Przód szuflady', z - T, [0, 0, -1]], ['Tył szuflady', boxZ, [0, 0, 1]]] as const) {
        band(add({ name, role: 'drawer', position: [boxX + T, base, depth], size: [outer - 2 * T, boxHeight, T], along: X, face }), edge, Y)
      }
      add({ name: 'Dno szuflady', role: 'drawerBottom', materialId: backBoard.id, position: [boxX, floor, boxZ], size: [outer, backBoard.thickness, slide], along: X, face: Y })
      need('confirmat', 8)
    }
  }
  const railIn = (from: number, to: number, y: number) => {
    need('rail', (to - from) / 1000)
    fittings.push({ position: [from, y - 13, D / 2 - 13], size: [to - from, 26, 26] })
  }

  const lids = spans.map((_, index) => (index === spans.length - 1 ? roof : (shelves.find((shelf) => Math.abs(shelf.position[1] - spans[index]!.open[1]) < 0.2) ?? null)))
  for (const [at, { section, from, to, open, front: [low, high] }] of spans.entries()) {
    scope = `${section.id}:`
    const clear = open[1] - open[0]
    const opening: Opening = { from: x0, to: x1, low, high, host: [left, right], roof: lids[at]!, z: D, sheet: front }
    if (section.rail && section.kind !== 'drawers') railIn(T, W - T, open[1] - 60)
    if (section.kind === 'doors' || section.kind === 'open') {
      for (let index = 1; index <= section.shelves; index += 1) band(shelfBetween([left, right], T, W - T, round(open[0] + (clear * index) / (section.shelves + 1) - T / 2), open, 20), edge, Z)
    }
    if (section.kind === 'doors' && section.count > 0) {
      if (blind > 0 && section.count > 1) issues.push('Szafka narożna powinna mieć jedno skrzydło — drugie nie ma do czego się zamocować.')
      // Przy narożniku zawias jest po stronie boku, a nie ślepej części.
      doorsIn(opening, section.count, blind > 0 && (section.hinge === 'left' || section.hinge === 'right') ? (cabinet.blindSide === 'left' ? 'right' : 'left') : section.hinge, () => dividers.map((line) => line + T / 2))
    }
    if (section.kind === 'drawers' && section.count > 0) {
      if (blind > 0) issues.push('Szuflady w szafce narożnej mogą zahaczać o sąsiednie fronty.')
      drawersIn({ ...opening, low: from, high: to }, Array.from({ length: section.count }, () => (to - from) / section.count), { x: [T, W - T], y: open })
    }
  }

  // ─── Elementy dodane w edytorze ───────────────────────────────────────────
  if (cabinet.additions.length > 0) {
    const named = new Map(panels.filter(({ code }) => code).map((panel) => [norm(panel.code), panel]))
    /** Góra ma jedną nazwę, niezależnie od tego, czy to pełny wieniec, czy trawersy. */
    const topPanel = TOP_CODES.map((code) => named.get(code)).find(Boolean)
    if (topPanel) TOP_CODES.forEach((code) => named.set(code, topPanel))
    const owners = new Map<string, Addition>()
    for (const addition of cabinet.additions) if (addition.kind === 'partition' || addition.kind === 'fixed' || addition.kind === 'shelf' || addition.kind === 'board') for (let index = 0; index < addition.count; index += 1) owners.set(norm(itemCode(addition.code, index)), addition)
    const variables = new Map(cabinet.variables.map((item) => [norm(item.name), item.value]))
    const open = new Set<string>()
    const done = new Set<string>()
    const guarded = <T,>(key: string, label: string, run: () => T): T => {
      if (open.has(key)) throw new Error(`„${label}” zależy od siebie samego.`)
      open.add(key)
      try {
        return run()
      } finally {
        open.delete(key)
      }
    }
    const panelOf = (code: string): Panel | undefined => {
      const key = norm(code)
      const owner = owners.get(key)
      if (owner && !done.has(owner.id)) structure(owner)
      return named.get(key)
    }
    const value = (formula: string): number =>
      evaluate(formula, (name, field) => {
        const key = norm(name)
        if (field === null) {
          const own = variables.get(key)
          if (own !== undefined) return guarded(`zmienna ${key}`, name, () => value(own))
          const known: Record<string, number> = { szerokosc: W, wysokosc: H, glebokosc: D, slepa: blind, plyta: T, front: F }
          if (known[key] !== undefined) return known[key]
          throw new Error(`Nie znam nazwy „${name}”.`)
        }
        const panel = panelOf(name)
        if (!panel) throw new Error(`Nie ma elementu „${name}”.`)
        const { position: [x, y, z], size: [sx, sy, sz], length, width, thickness } = panel
        const fields: Record<string, number> = { x, y, z: z + sz - D, grubosc: thickness, dlugosc: length, szerokosc: width, prawa: x + sx, gora: y + sy }
        const found = fields[norm(field)]
        if (found === undefined) throw new Error(`Element nie ma pola „${field}”. Są: X, Y, Z, grubość, długość, szerokość.`)
        return found
      })
    /** Płaszczyzna ograniczająca przestrzeń i krawędź frontu przy każdym sposobie nakładania. */
    const limit = (formula: string, side: 'left' | 'right' | 'bottom' | 'top') => {
      const panel = /^[\p{L}\p{N}_]+$/u.test(formula) ? panelOf(formula) : undefined
      if (!panel) {
        const plane = round(value(formula))
        return { panel: null, plane, edge: () => plane }
      }
      const axis = side === 'left' || side === 'right' ? 0 : 1
      const low = panel.position[axis]
      const high = low + panel.size[axis]
      const starts = side === 'left' || side === 'bottom'
      const plane = round(starts ? high : low)
      const outer = starts ? low : high
      const isShell = [left, right].includes(panel) || panel.code === 'wieniec_dolny' || panel === topPanel
      return { panel, plane, edge: (cover: Addition['covers']['left']) => (cover === 'none' ? plane : cover === 'half' || (cover === 'auto' && !isShell) ? round((low + high) / 2) : round(outer)) }
    }
    const boundsOf = (addition: Addition) => {
      const bounds = { left: limit(addition.left, 'left'), right: limit(addition.right, 'right'), bottom: limit(addition.bottom, 'bottom'), top: limit(addition.top, 'top') }
      if (bounds.right.plane - bounds.left.plane < 1 || bounds.top.plane - bounds.bottom.plane < 1) throw new Error('W tej przestrzeni nie ma miejsca.')
      return bounds
    }
    const gapsOf = (addition: Addition) => addition.gaps.split(';').filter((item) => item.trim()).map(value)
    const sheetOf = (addition: Addition) => (addition.material === 'carcass' ? carcass : addition.material === 'front' ? front : addition.material === 'back' ? backBoard : board(catalog, addition.material))
    /** Każdy dodatek liczy się osobno: błąd w jednym nie psuje reszty szafki. */
    const attempt = (addition: Addition, run: () => void) => {
      const before = { scope, origin }
      scope = `${addition.id}:`
      origin = addition.id
      try {
        run()
      } catch (error) {
        // Zostają elementy policzone po drodze na potrzeby formuł; znika tylko to, co należało do tego dodatku.
        const mine = ({ key }: { key: string }) => key.startsWith(`${addition.id}:`)
        panels = panels.filter((panel) => !mine(panel))
        ledger = ledger.filter(({ owners }) => !owners.some((key) => mine({ key })))
        for (let index = pins.length - 1; index >= 0; index -= 1) if (mine(pins[index]!.shelf)) pins.splice(index, 1)
        const message = error instanceof Error ? error.message : 'Nie da się policzyć.'
        faults[addition.id] = message
        issues.push(`${additionName(addition)} (${addition.code}): ${message}`)
      } finally {
        ;({ scope, origin } = before)
      }
    }
    const finishBoard = (panel: Panel, addition: Addition, index: number) => {
      panel.code = itemCode(addition.code, index)
      if (panels.includes(panel)) named.set(norm(panel.code), panel)
      const sheet = board(catalog, panel.materialId)
      if (!sheet.ordered) for (const side of addition.edged) if (edgeAt(panel, side)) band(panel, sheet.id === front.id && front.id !== carcass.id ? materials.frontEdge : edge, SIDE_VECTORS[side])
      if (addition.name) panel.name = addition.count > 1 && addition.kind === 'board' ? `${addition.name} ${index + 1}` : addition.name
    }
    /** Położenie przegród, półek i formatek. Liczone na żądanie, bo jedne mogą zależeć od drugich. */
    function structure(addition: Addition): void {
      guarded(addition.id, addition.code, () =>
        attempt(addition, () => {
          const sheet = sheetOf(addition)
          const thick = sheet.thickness
          const deepest = deep - addition.setback
          if (addition.kind === 'board') {
            const [x, y, z, length, width] = [addition.x, addition.y, addition.z, addition.length, addition.width].map(value) as [number, number, number, number, number]
            if (length < 1 || width < 1) throw new Error('Długość i szerokość muszą być większe od zera.')
            const size: Vec = addition.plane === 'side' ? [thick, length, width] : addition.plane === 'flat' ? [length, thick, width] : [width, length, thick]
            const [along, face]: [Vec, Vec] = addition.plane === 'side' ? [Y, X] : addition.plane === 'flat' ? [X, Y] : [Y, flip(Z)]
            finishBoard(add({ name: 'Formatka', role: 'panel', materialId: sheet.id, position: [x, y, D + z - size[2]], size, along, face }), addition, 0)
            return
          }
          const { left: l, right: r, bottom: b, top: t } = boundsOf(addition)
          const upright = addition.kind === 'partition'
          const start = upright ? l.plane : b.plane
          const total = (upright ? r.plane : t.plane) - start
          const gaps = gapsOf(addition)
          const places = addition.kind === 'shelf' && gaps.length === 0 ? Array.from({ length: addition.count }, (_, index) => round((total * (index + 1)) / (addition.count + 1) - thick / 2)) : spread(total, thick, addition.count, gaps)
          if (!places) throw new Error('Elementy nie mieszczą się w tej przestrzeni.')
          places.forEach((place, index) => {
            if (upright) finishBoard(add({ name: 'Przegroda', role: 'partition', materialId: sheet.id, position: [start + place, b.plane, B], size: [thick, t.plane - b.plane, deepest], along: Y, face: X }), addition, index)
            else if (addition.kind === 'fixed') finishBoard(add({ name: 'Półka stała', role: 'horizontal', materialId: sheet.id, position: [l.plane, start + place, B], size: [r.plane - l.plane, thick, deepest], along: X, face: Y }), addition, index)
            else {
              const shelf = shelfBetween([l.panel, r.panel], l.plane, r.plane, round(start + place), [b.plane, t.plane], addition.setback, sheet)
              finishBoard(shelf, addition, index)
            }
          })
        }),
      )
      done.add(addition.id)
    }
    const ordered = cabinet.additions
    for (const addition of ordered) if (['partition', 'fixed', 'shelf', 'board'].includes(addition.kind) && !done.has(addition.id)) {
      try {
        structure(addition)
      } catch {
        done.add(addition.id)
      }
    }

    // Łączenia: każdy stały element łączy się z tym, czego naprawdę dotyka.
    const structural = panels.filter(isStructure)
    for (const panel of structural) {
      const addition = ordered.find(({ id }) => id === panel.addition)
      if (!addition || !addition.joined) continue
      const axis = panel.along[0] ? 0 : 1
      const other = axis === 0 ? 1 : 0
      const middle = round(panel.position[other] + panel.size[other] / 2)
      if (panel.face[2]) continue
      for (const out of axis === 0 ? [flip(X), X] : [flip(Y), Y]) {
        const forward = out[axis]! > 0
        const plane = round(panel.position[axis] + (forward ? panel.size[axis] : 0))
        for (const host of structural) {
          if (host === panel || Math.abs(host.face[axis]) !== 1) continue
          const touch = host.position[axis] + (forward ? 0 : host.size[axis])
          if (Math.abs(touch - plane) > 0.6 || middle < host.position[other] || middle > host.position[other] + host.size[other]) continue
          const from = Math.max(panel.position[2], host.position[2])
          const run = Math.min(panel.position[2] + panel.size[2], host.position[2] + host.size[2]) - from
          if (run >= 40) fasten(panel, host, out, plane, middle, from, run, run > 400 ? 3 : 2)
        }
      }
    }

    const linesAt = (side: Panel) =>
      panels.filter((panel) => (panel.role === 'horizontal' || panel.role === 'panel') && panel.face[1] && !['wieniec_dolny', 'wieniec_górny'].includes(panel.code) && panel.position[0] <= side.position[0] + side.size[0] + 1 && panel.position[0] + panel.size[0] >= side.position[0] - 1).map((panel) => panel.position[1] + panel.size[1] / 2)
    for (const addition of ordered) {
      if (addition.kind === 'rail') attempt(addition, () => {
        const { left: l, right: r, bottom: b, top: t } = boundsOf(addition)
        const [down = 60] = gapsOf(addition)
        if (t.plane - down < b.plane) throw new Error('Drążek nie mieści się w tej przestrzeni.')
        railIn(l.plane, r.plane, t.plane - down)
      })
      if (addition.kind !== 'doors' && addition.kind !== 'drawers') continue
      attempt(addition, () => {
        const { left: l, right: r, bottom: b, top: t } = boundsOf(addition)
        const { covers, inset } = addition
        const sheet = addition.material === 'carcass' ? front : sheetOf(addition)
        const edgeOf = (bound: typeof l, side: keyof typeof covers) => (inset ? bound.plane : bound.edge(covers[side]))
        const opening: Opening = { from: edgeOf(l, 'left'), to: edgeOf(r, 'right'), low: edgeOf(b, 'bottom'), high: edgeOf(t, 'top'), host: [l.panel, r.panel], roof: t.panel, z: inset ? D - sheet.thickness : D, sheet }
        const first = panels.length
        if (addition.kind === 'doors') doorsIn(opening, addition.count, addition.hinge, linesAt)
        else {
          const total = opening.high - opening.low
          const given = gapsOf(addition).slice(0, addition.count)
          const rest = given.length < addition.count ? (total - given.reduce((sum, item) => sum + item, 0)) / (addition.count - given.length) : 0
          if (rest < 0 || (given.length === addition.count && Math.abs(given.reduce((sum, item) => sum + item, 0) - total) > 1)) throw new Error(`Fronty szuflad muszą razem mieć ${round(total)} mm.`)
          drawersIn(opening, Array.from({ length: addition.count }, (_, index) => given[index] ?? rest), { x: [l.plane, r.plane], y: [b.plane, t.plane] })
        }
        if (addition.name) for (const panel of panels.slice(first)) if (panel.role === 'front') panel.name = addition.name
      })
    }

    // Kolizje elementów wewnątrz szafki.
    for (let a = 0; a < panels.length; a += 1) {
      for (let b = a + 1; b < panels.length; b += 1) {
        const [one, two] = [panels[a]!, panels[b]!]
        if (!one.addition && !two.addition) continue
        if (one.position.every((value, axis) => value < two.position[axis]! + two.size[axis]! - 0.6 && two.position[axis]! < value + one.size[axis]! - 0.6)) {
          const message = `Kolizja: „${one.name}”${one.code && ` (${one.code})`} wchodzi w „${two.name}”${two.code && ` (${two.code})`}.`
          issues.push(message)
          for (const panel of [one, two]) if (panel.addition) faults[panel.addition] ??= message
        }
      }
    }
  }

  // Podpórki półek ustępują zawiasom i łączeniom: dwa otwory nigdy nie zachodzą na siebie.
  for (const { side, at, dir, shelf, main } of pins) {
    const near = (drill: Drill) => Math.hypot(drill.at[1] - at[1], drill.at[2] - at[2])
    // Półki po obu stronach przegrody na tej samej wysokości mają jeden wspólny otwór.
    if (side.drills.some((drill) => near(drill) < 0.1 && drill.diameter === 5 && dot(drill.dir, dir) < 0)) {
      side.drills.push({ at, dir, diameter: 5, depth: 12, through: false, mate: shelf.key })
      continue
    }
    const clash = side.drills.some((drill) => near(drill) < (drill.diameter + 5) / 2 + 3)
    if (!clash) side.drills.push({ at, dir, diameter: 5, depth: 12, through: false, mate: shelf.key })
    else if (main && shelf.addition) issues.push(`Podpórka półki ${shelf.code} wypada na innym otworze — przesuń półkę o kilka milimetrów.`)
  }

  if (cabinet.kind !== 'wall' && cabinet.elevation >= 40) need('leg', W > 900 ? 6 : 4)
  if (cabinet.kind === 'wall') need('hanger', 2)
  if (inner < 100) issues.push('Szafka jest za wąska na korpus.')
  return finish()
}

/** Porządkuje otwory z dwóch stron jednej płyty: wspólne idą na wylot, a wiercona strona to ta, na której coś jest. */
function settle(panel: Panel, issues: string[]): void {
  const flat = (drill: Drill) => dot(drill.dir, panel.face)
  const gone = new Set<Drill>()
  const plane = panel.face.findIndex((value) => value !== 0)
  const distance = (a: Drill, b: Drill) => Math.hypot(...a.at.map((value, axis) => (axis === plane ? 0 : value - b.at[axis]!)))
  const faces = panel.drills.filter((drill) => flat(drill) !== 0)
  faces.forEach((one, index) => {
    for (const two of faces.slice(index + 1)) {
      if (gone.has(one) || gone.has(two) || flat(one) * flat(two) > 0) continue
      const apart = distance(one, two)
      if (apart < 0.1 && one.diameter === two.diameter) {
        if (one.through && two.through) issues.push(`„${panel.name}”: konfirmaty z obu stron wypadają w tym samym miejscu. Przesuń jedną półkę albo wybierz kołki.`)
        else if (one.depth + two.depth > panel.thickness - 2) {
          one.through = true
          one.depth = panel.thickness
          gone.add(two)
        }
      } else if (apart < (one.diameter + two.diameter) / 2 + 1 && (one.through || two.through || one.depth + two.depth > panel.thickness - 1)) issues.push(`„${panel.name}”: otwory z obu stron trafiają na siebie. Przesuń półkę albo drzwi.`)
    }
  })
  panel.drills = panel.drills.filter((drill) => !gone.has(drill))
  const blind = panel.drills.filter((drill) => flat(drill) !== 0 && !drill.through)
  if (blind.length > 0 && blind.every((drill) => flat(drill) > 0)) turn(panel)
}

/** Odwraca formatkę na drugą stronę: szerokość biegnie wtedy w przeciwną stronę. */
function turn(panel: Panel): void {
  panel.face = flip(panel.face)
  panel.edging = { ...panel.edging, y0: panel.edging.y1, y1: panel.edging.y0 }
}

/** Ta sama formatka widziana od spodu, dla programu na drugą stronę. */
export function flipped(panel: Panel): Panel {
  const other = { ...panel }
  turn(other)
  return other
}
/** Czy formatka ma nieprzelotowe otwory od spodu, czyli trzeba ją na maszynie obrócić. */
export const twoSided = (panel: Panel): boolean => panel.drills.some((drill) => !drill.through && dot(drill.dir, panel.face) > 0)
