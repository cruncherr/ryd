import { board } from './catalog'
import type { Cabinet, CabinetShape, Catalog, Design, HardwareKey, Section } from './types'

/**
 * Z opisu szafki powstają formatki z położeniem, okleiną i wierceniami oraz okucia.
 *
 * Układ szafki: x w prawo, y w górę od dołu korpusu, z od ściany do przodu; początek w lewym dolnym tylnym rogu.
 * Widok 3D, rozpiska i pliki maszynowe korzystają z tych samych paneli, więc nie mogą się rozjechać.
 */

export type Vec = readonly [number, number, number]
export type PanelRole = 'side' | 'horizontal' | 'shelf' | 'stretcher' | 'back' | 'front' | 'blind' | 'drawer' | 'drawerBottom' | 'panel'

/** Otwór w układzie szafki: punkt wejścia wiertła, kierunek wiercenia i głębokość. */
export type Drill = { at: Vec; dir: Vec; diameter: number; depth: number; through: boolean }

/** Okleina na czterech krawędziach formatki, nazwana od strony długości (X) i szerokości (Y) na maszynie. */
export type Edging = { x0: string | null; x1: string | null; y0: string | null; y1: string | null }

export type Panel = {
  id: string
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
export type Built = { panels: Panel[]; hardware: Hardware; drawers: number; issues: string[] }

const NONE: Edging = { x0: null, x1: null, y0: null, y1: null }
const X: Vec = [1, 0, 0]
const Y: Vec = [0, 1, 0]
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const flip = (v: Vec): Vec => [v[0] ? -v[0] : 0, v[1] ? -v[1] : 0, v[2] ? -v[2] : 0]
const round = (value: number): number => Math.round(value * 10) / 10

/** Oś leżąca na maszynie w poprzek formatki — prawoskrętnie do długości i strony wiercenia. */
export const acrossOf = (panel: Pick<Panel, 'along' | 'face'>): Vec => cross(panel.face, panel.along)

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

export function buildCabinet(cabinet: Pick<Cabinet, 'id'> & CabinetShape, design: Pick<Design, 'materials' | 'handles' | 'joint'>, catalog: Catalog): Built {
  const { width: W, height: H, depth: D } = cabinet
  const { materials } = design
  const { rules } = catalog
  const carcass = board(catalog, cabinet.carcass ?? materials.carcass)
  const front = board(catalog, cabinet.front ?? materials.front)
  const backBoard = board(catalog, materials.back, 'back')
  const T = carcass.thickness
  const F = front.thickness
  const panels: Panel[] = []
  const hardware: Hardware = {}
  const issues: string[] = []
  let drawers = 0
  const need = (key: HardwareKey, count: number) => {
    if (count > 0) hardware[key] = round((hardware[key] ?? 0) + count)
  }

  const add = (data: { name: string; role: PanelRole; position: Vec; size: Vec; along: Vec; face: Vec; materialId?: string; edging?: Partial<Edging> }): Panel => {
    const position = data.position.map(round) as unknown as Vec
    const size = data.size.map(round) as unknown as Vec
    const measure = (axis: Vec) => Math.abs(dot(size, axis))
    const panel: Panel = {
      id: `${cabinet.id}:${panels.length}`,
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
  const FRONT_SIDE: Vec = [0, 0, 1]

  const addFront = (name: string, role: PanelRole, x: number, y: number, w: number, h: number): Panel => {
    const gap = rules.gap
    const panel = add({ name, role, materialId: front.id, position: [x + gap / 2, y + gap / 2, D], size: [w - gap, h - gap, F], along: Y, face: [0, 0, -1] })
    if (!front.ordered) band(panel, materials.frontEdge, X, flip(X), Y, flip(Y))
    return panel
  }

  /** Uchwyt: dwa otwory na wylot; pionowo przy drzwiach, poziomo przy szufladach. */
  const addHandle = (panel: Panel, x: number, y: number, vertical: boolean) => {
    if (!design.handles) return
    need('handle', 1)
    const half = rules.handleSpacing / 2
    for (const shift of half > 0 ? [-half, half] : [0]) {
      const at: Vec = [round(vertical ? x : x + shift), round(vertical ? y + shift : y), D]
      panel.drills.push({ at, dir: [0, 0, 1], diameter: 5, depth: F, through: true })
    }
  }

  /** Gotowy system szuflad: boki kupuje się z prowadnicami, a z płyty 16 mm powstają dno i tył. */
  const drawerBox = (floor: number, roof: number, slide: number) => {
    const { name, bottom, back, length, backs } = catalog.drawer
    const sheet = catalog.boards.find((item) => item.use === 'board' && item.thickness === 16 && !item.ordered)
    if (!sheet) return void issues.push('Szuflady systemowe potrzebują w cenniku płyty o grubości 16 mm.')
    if (bottom === null || back === null || length === null || backs.length === 0) return void issues.push(`Uzupełnij w cenniku wymiary systemu „${name}” z karty producenta. Bez nich brakuje den i tyłów szuflad.`)
    const room = roof - floor - sheet.thickness
    const height = Math.max(...backs.filter((value) => value <= room))
    if (!Number.isFinite(height)) return void issues.push(`Szuflady są za niskie na system „${name}” — zmniejsz ich liczbę.`)
    const light = W - 2 * T
    const base = light - bottom
    const rear = light - back
    if (base < 100 || rear < 100) return void issues.push(`Szafka jest za wąska na system „${name}”.`)
    add({ name: 'Dno szuflady', role: 'drawerBottom', materialId: sheet.id, position: [T + bottom / 2, floor, D - slide], size: [base, sheet.thickness, slide - length], along: X, face: Y })
    add({ name: 'Tył szuflady', role: 'drawer', materialId: sheet.id, position: [T + back / 2, floor + sheet.thickness, D - slide], size: [rear, height, sheet.thickness], along: X, face: [0, 0, 1] })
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
    if (!front.ordered) band(panel, materials.frontEdge, ...(flat ? [X, flip(X), FRONT_SIDE] : [Y, flip(Y), ...(upright ? [FRONT_SIDE] : [X, flip(X)])]))
    return { panels, hardware, drawers, issues }
  }

  if (cabinet.kind === 'front') {
    const panel = addFront('Front', 'front', 0, 0, W, H)
    addHandle(panel, W / 2, H - 60, false)
    return { panels, hardware, drawers, issues }
  }

  // ─── Korpus ────────────────────────────────────────────────────────────────
  const B = cabinet.back ? backBoard.thickness : 0
  const inner = W - 2 * T
  const deep = D - B
  const { edge } = materials
  const left = add({ name: 'Bok lewy', role: 'side', position: [0, 0, B], size: [T, H, deep], along: Y, face: X })
  const right = add({ name: 'Bok prawy', role: 'side', position: [W - T, 0, B], size: [T, H, deep], along: Y, face: flip(X) })
  for (const side of [left, right]) band(side, edge, FRONT_SIDE, ...(cabinet.kind === 'wall' ? [flip(Y)] : []))

  /** Łączy element poziomy z bokami: konfirmat na wylot przez bok albo kołek. */
  const join = (panel: Panel, count: number) => {
    const [, y, z] = panel.position
    const run = panel.size[2]
    const middle = round(y + T / 2)
    const inset = Math.min(SYSTEM_LINE, run / 4)
    const confirmat = design.joint === 'confirmat'
    for (let index = 0; index < count; index += 1) {
      const depth = round(z + inset + (count === 1 ? 0 : (index * (run - 2 * inset)) / (count - 1)))
      const side = { diameter: confirmat ? 7 : 8, depth: confirmat ? T : 13, through: confirmat }
      const end = { diameter: confirmat ? 5 : 8, depth: confirmat ? 50 : 24, through: false }
      left.drills.push({ at: [T, middle, depth], dir: flip(X), ...side })
      right.drills.push({ at: [W - T, middle, depth], dir: X, ...side })
      panel.drills.push({ at: [T, middle, depth], dir: X, ...end }, { at: [W - T, middle, depth], dir: flip(X), ...end })
    }
    need(confirmat ? 'confirmat' : 'dowel', count * 2)
  }
  const across = (name: string, role: PanelRole, y: number, z: number, run: number, joints: number): Panel => {
    const panel = add({ name, role, position: [T, y, z], size: [inner, T, run], along: X, face: Y })
    band(panel, edge, FRONT_SIDE)
    join(panel, joints)
    return panel
  }

  const joints = deep > 400 ? 3 : 2
  across('Wieniec dolny', 'horizontal', 0, B, deep, joints)
  if (cabinet.top === 'panel') across('Wieniec górny', 'horizontal', H - T, B, deep, joints)
  else {
    across('Trawers przedni', 'stretcher', H - T, D - STRETCHER, STRETCHER, 2)
    across('Trawers tylny', 'stretcher', H - T, B, STRETCHER, 2)
  }
  if (cabinet.back) {
    const back = add({ name: 'Plecy', role: 'back', materialId: backBoard.id, position: [1, 1, 0], size: [W - 2, H - 2, B], along: Y, face: [0, 0, -1] })
    if (back.width > backBoard.sheetWidth) issues.push('Plecy są szersze niż arkusz — podziel szafkę.')
  }

  const { spans, dividers, problem } = layoutSections(cabinet, T)
  if (problem) issues.push(problem)
  dividers.forEach((y) => across('Półka stała', 'horizontal', y, B, deep, joints))

  // ─── Fronty, półki i szuflady ─────────────────────────────────────────────
  const blind = Math.min(cabinet.blind, W - 100)
  const x0 = cabinet.blindSide === 'left' ? blind : 0
  const x1 = cabinet.blindSide === 'right' ? W - blind : W
  if (blind > 0) addFront('Blenda narożna', 'blind', cabinet.blindSide === 'left' ? 0 : W - blind, 0, blind, H)

  const pins: Array<{ side: Panel; at: Vec; dir: Vec }> = []
  for (const { section, from, to, open, front: [low, high] } of spans) {
    const clear = open[1] - open[0]
    if (section.rail && section.kind !== 'drawers') need('rail', inner / 1000)

    if (section.kind === 'doors' || section.kind === 'open') {
      for (let index = 1; index <= section.shelves; index += 1) {
        const y = round(open[0] + (clear * index) / (section.shelves + 1) - T / 2)
        const shelf = add({ name: 'Półka', role: 'shelf', position: [T + 1, y, B], size: [inner - 2, T, deep - 20], along: X, face: Y })
        band(shelf, edge, FRONT_SIDE)
        need('shelfPin', 4)
        for (const shift of [-32, 0, 32]) {
          const height = round(y + shift)
          if (height < open[0] + 20 || height > open[1] - 20) continue
          for (const depth of [B + SYSTEM_LINE, D - SYSTEM_LINE - 20]) {
            pins.push({ side: left, at: [T, height, depth], dir: flip(X) }, { side: right, at: [W - T, height, depth], dir: X })
          }
        }
      }
      if (section.shelves > 0 && inner > 900) issues.push(`Półka o długości ${Math.round(inner)} mm może się ugiąć — rozważ podział szafki.`)
    }

    if (section.kind === 'doors' && section.count > 0) {
      const wing = (x1 - x0) / section.count
      const height = high - low
      if (wing > 600) issues.push(`Drzwi mają ${Math.round(wing)} mm szerokości — zalecane jest najwyżej 600 mm.`)
      if (section.count > 2) issues.push('Więcej niż dwa skrzydła wymagają przegrody pionowej — lepiej wstaw dwie szafki obok siebie.')
      if (blind > 0 && section.count > 1) issues.push('Szafka narożna powinna mieć jedno skrzydło — drugie nie ma do czego się zamocować.')
      for (let index = 0; index < section.count; index += 1) {
        let hinge = section.count === 1 ? section.hinge : index === 0 ? 'left' : 'right'
        // Przy narożniku zawias jest po stronie boku, a nie ślepej części.
        if (blind > 0 && section.count === 1) hinge = cabinet.blindSide === 'left' ? 'right' : 'left'
        const x = x0 + index * wing
        const door = addFront('Drzwi', 'front', x, low, wing, height)
        const hingeX = hinge === 'left' ? door.position[0] + 22.5 : door.position[0] + door.size[0] - 22.5
        const side = hinge === 'left' ? left : right
        for (const offset of hingeHeights(door.size[1])) {
          // Prowadnik zawiasu nie może wypaść na półce stałej, więc odsuwamy go w bliższą stronę.
          let y = round(door.position[1] + offset)
          const shelf = dividers.map((line) => line + T / 2).find((line) => Math.abs(line - y) < 50)
          if (shelf !== undefined) y = round(shelf + (y < shelf ? -50 : 50))
          need('hinge', 1)
          door.drills.push({ at: [round(hingeX), y, D], dir: [0, 0, 1], diameter: 35, depth: 13, through: false })
          for (const shift of [-16, 16]) {
            side.drills.push({ at: [hinge === 'left' ? T : W - T, round(y + shift), D - SYSTEM_LINE], dir: hinge === 'left' ? flip(X) : X, diameter: 5, depth: 12, through: false })
          }
        }
        const reach = Math.min(rules.handleSpacing / 2 + 50, door.size[1] / 2)
        const handleY = cabinet.kind === 'wall' ? door.position[1] + reach : cabinet.elevation + low > 1200 ? door.position[1] + reach : cabinet.kind === 'tall' && height > 1200 ? Math.min(1000, door.position[1] + door.size[1] - reach) : door.position[1] + door.size[1] - reach
        addHandle(door, hinge === 'left' ? door.position[0] + door.size[0] - 40 : door.position[0] + 40, handleY, true)
      }
    }

    if (section.kind === 'drawers' && section.count > 0) {
      const each = (to - from) / section.count
      const slide = SLIDE_LENGTHS.filter((length) => length <= deep - 10).pop()
      if (!slide) issues.push(`Szafka jest za płytka na szuflady (najkrótsza prowadnica ma ${SLIDE_LENGTHS[0]} mm).`)
      if (blind > 0) issues.push('Szuflady w szafce narożnej mogą zahaczać o sąsiednie fronty.')
      for (let index = 0; index < section.count; index += 1) {
        const y = from + index * each
        const face = addFront('Front szuflady', 'front', x0, y, x1 - x0, each)
        addHandle(face, face.position[0] + face.size[0] / 2, face.position[1] + face.size[1] / 2, false)
        if (!slide) continue
        drawers += 1
        need('slide', 1)
        if (catalog.drawer.kind === 'box') {
          drawerBox(Math.max(y, open[0]) + 12, Math.min(y + each, open[1]) - 10, slide)
          continue
        }
        // Skrzynia z płyty korpusu: boki między frontem a plecami, dno HDF od spodu.
        const floor = Math.max(y, open[0]) + 12
        const roof = Math.min(y + each, open[1]) - 10
        const boxHeight = Math.min(200, Math.floor(roof - floor - backBoard.thickness))
        const outer = inner - rules.drawerClearance
        const boxX = T + rules.drawerClearance / 2
        const boxZ = D - slide
        if (boxHeight < 45) {
          issues.push('Szuflady są za niskie na skrzynię — zmniejsz ich liczbę.')
          continue
        }
        const low = floor + backBoard.thickness
        const boxSide = (name: string, x: number, inward: Vec) => band(add({ name, role: 'drawer', position: [x, low, boxZ], size: [T, boxHeight, slide], along: [0, 0, 1], face: inward }), edge, Y)
        boxSide('Bok szuflady lewy', boxX, X)
        boxSide('Bok szuflady prawy', boxX + outer - T, flip(X))
        for (const [name, z, face] of [['Przód szuflady', D - T, [0, 0, -1]], ['Tył szuflady', boxZ, [0, 0, 1]]] as const) {
          band(add({ name, role: 'drawer', position: [boxX + T, low, z], size: [outer - 2 * T, boxHeight, T], along: X, face }), edge, Y)
        }
        add({ name: 'Dno szuflady', role: 'drawerBottom', materialId: backBoard.id, position: [boxX, floor, boxZ], size: [outer, backBoard.thickness, slide], along: X, face: Y })
        need('confirmat', 8)
      }
    }
  }

  // Podpórki półek ustępują zawiasom i łączeniom: dwa otwory nigdy nie zachodzą na siebie.
  for (const { side, at, dir } of pins) {
    const clash = side.drills.some((drill) => Math.hypot(drill.at[1] - at[1], drill.at[2] - at[2]) < (drill.diameter + 5) / 2 + 3)
    if (!clash) side.drills.push({ at, dir, diameter: 5, depth: 12, through: false })
  }

  if (cabinet.kind !== 'wall' && cabinet.elevation >= 40) need('leg', W > 900 ? 6 : 4)
  if (cabinet.kind === 'wall') need('hanger', 2)
  if (inner < 100) issues.push('Szafka jest za wąska na korpus.')
  return { panels, hardware, drawers, issues: [...new Set(issues)] }
}
