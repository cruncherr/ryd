import { board } from './catalog'
import type { Cabinet, Catalog, Design, Opening, Wall } from './types'

/** Położenie szafek w pomieszczeniu, ciągi (blaty i cokoły) oraz ostrzeżenia. */

export type Box = { min: [number, number, number]; max: [number, number, number] }
type Placed = { wall: Wall; offset: number; gap?: number; elevation: number; width: number; height: number; depth: number }

export const wallLength = (room: Design['room'], wall: Wall): number => (wall === 'A' || wall === 'C' ? room.width : room.depth)

/** Obrót szafki wokół osi pionowej. */
export const WALL_ANGLE: Record<Wall, number> = { A: 0, B: -Math.PI / 2, C: Math.PI, D: Math.PI / 2 }

/** Lewy dolny tylny róg szafki w pomieszczeniu (x w prawo, y w górę, z od ściany A). */
export function originOf(room: Design['room'], { wall, offset, gap = 0, elevation }: Pick<Placed, 'wall' | 'offset' | 'gap' | 'elevation'>): [number, number, number] {
  if (wall === 'A') return [offset, elevation, gap]
  if (wall === 'B') return [room.width - gap, elevation, offset]
  if (wall === 'C') return [room.width - offset, elevation, room.depth - gap]
  return [gap, elevation, room.depth - offset]
}

export function boxOf(room: Design['room'], item: Placed): Box {
  const [x, y, z] = originOf(room, item)
  const { width: w, height: h, depth: d, wall } = item
  const [dx, dz] = wall === 'A' ? [w, d] : wall === 'B' ? [-d, w] : wall === 'C' ? [-w, -d] : [d, -w]
  return { min: [Math.min(x, x + dx), y, Math.min(z, z + dz)], max: [Math.max(x, x + dx), y + h, Math.max(z, z + dz)] }
}

export const overlaps = (a: Box, b: Box, tolerance = 1): boolean => a.min.every((value, axis) => value < b.max[axis]! - tolerance && b.min[axis]! < a.max[axis]! - tolerance)

export type Run = { wall: Wall; gap: number; from: number; to: number; cabinets: Cabinet[] }

/** Szafki stojące jedna przy drugiej — dla wspólnego blatu albo cokołu. */
export function runs(cabinets: Cabinet[], same: (a: Cabinet, b: Cabinet) => boolean = () => true): Run[] {
  const result: Run[] = []
  const sorted = [...cabinets].sort((a, b) => a.wall.localeCompare(b.wall) || a.gap - b.gap || a.offset - b.offset)
  for (const cabinet of sorted) {
    const run = result[result.length - 1]
    const end = cabinet.offset + cabinet.width
    if (run && run.wall === cabinet.wall && cabinet.offset - run.to <= 3 && cabinet.offset >= run.from && same(run.cabinets[run.cabinets.length - 1]!, cabinet)) {
      run.to = Math.max(run.to, end)
      run.cabinets.push(cabinet)
    } else result.push({ wall: cabinet.wall, gap: cabinet.gap, from: cabinet.offset, to: end, cabinets: [cabinet] })
  }
  return result
}

export type Worktop = { wall: Wall; gap: number; from: number; length: number; depth: number; top: number; thickness: number }

export function worktops(design: Design, catalog: Catalog): Worktop[] {
  const material = board(catalog, design.materials.worktop, 'worktop')
  const topOf = (cabinet: Cabinet) => cabinet.elevation + cabinet.height
  // Blenda bywa wysunięta do lica frontów, więc nie wyznacza tylnej krawędzi blatu.
  const level = design.cabinets.filter((cabinet) => cabinet.worktop).map((cabinet) => (cabinet.kind === 'panel' && cabinet.gap < 700 ? { ...cabinet, gap: 0 } : cabinet))
  return runs(level, (a, b) => topOf(a) === topOf(b) && a.gap === b.gap).map((run) => ({
    wall: run.wall,
    // Blat wyspy przykrywa też panel przykręcony z tyłu.
    gap: run.gap - (run.gap < 700 ? 0 : (design.cabinets.find((item) => item.kind === 'panel' && item.wall === run.wall && item.gap + item.depth === run.gap && topOf(item) === topOf(run.cabinets[0]!) && item.offset < run.to && item.offset + item.width > run.from)?.depth ?? 0)),
    from: run.from,
    length: run.to - run.from,
    depth: material.sheetWidth,
    top: topOf(run.cabinets[0]!),
    thickness: material.thickness,
  }))
}

export type Plinth = { wall: Wall; gap: number; from: number; length: number; height: number; depth: number }

export function plinths(design: Design): Plinth[] {
  const standing = design.cabinets.filter((cabinet) => (cabinet.kind === 'base' || cabinet.kind === 'tall' || cabinet.kind === 'front') && cabinet.elevation >= 40)
  return runs(standing, (a, b) => a.elevation === b.elevation && a.gap === b.gap).map((run) => ({
    wall: run.wall,
    gap: run.gap,
    from: run.from,
    length: run.to - run.from,
    height: run.cabinets[0]!.elevation - 3,
    depth: Math.min(...run.cabinets.map(({ depth }) => depth)) - 40,
  }))
}

/** Pierwsze wolne miejsce na ścianie dla nowej szafki; gdy brak — koniec ściany. */
export function freeOffset(design: Design, item: Omit<Placed, 'offset'>): number {
  const limit = wallLength(design.room, item.wall) - item.width
  const others = [...design.cabinets.map((cabinet) => boxOf(design.room, cabinet)), ...design.openings.filter((opening) => opening.kind !== 'window' || item.elevation + item.height > opening.elevation).map((opening) => boxOf(design.room, { ...opening, depth: Math.max(opening.depth, 100) }))]
  const starts = [0, ...design.cabinets.filter(({ wall }) => wall === item.wall).map((cabinet) => cabinet.offset + cabinet.width), ...design.openings.filter(({ wall }) => wall === item.wall).map((opening) => opening.offset + opening.width)]
  // Szafki na sąsiedniej ścianie zajmują narożnik — próbujemy też zaraz za nimi.
  for (const cabinet of design.cabinets) starts.push(cabinet.depth + cabinet.gap + 20)
  const fits = [...new Set(starts)].sort((a, b) => a - b).find((offset) => offset <= limit && others.every((box) => !overlaps(boxOf(design.room, { ...item, offset }), box)))
  return Math.max(0, fits ?? limit)
}

export type Warning = { cabinetId: string | null; message: string }

const OPENING_NAME: Record<Opening['kind'], string> = { window: 'okno', door: 'drzwi', obstacle: 'przeszkodę' }

export function checkRoom(design: Design): Warning[] {
  const { room, cabinets, openings } = design
  const warnings: Warning[] = []
  const boxes = cabinets.map((cabinet) => boxOf(room, cabinet))
  cabinets.forEach((cabinet, index) => {
    const add = (message: string) => warnings.push({ cabinetId: cabinet.id, message })
    if (cabinet.offset + cabinet.width > wallLength(room, cabinet.wall)) add(`„${cabinet.name}” wychodzi poza ścianę ${cabinet.wall}.`)
    if (cabinet.elevation + cabinet.height > room.height) add(`„${cabinet.name}” jest wyższa niż pomieszczenie.`)
    for (let other = index + 1; other < cabinets.length; other += 1) {
      if (overlaps(boxes[index]!, boxes[other]!)) add(`„${cabinet.name}” nachodzi na „${cabinets[other]!.name}”.`)
    }
    for (const opening of openings) {
      // Okno i drzwi blokują pas przy ścianie, przeszkoda tyle, ile wystaje.
      if (overlaps(boxes[index]!, boxOf(room, { ...opening, depth: Math.max(opening.depth, opening.kind === 'obstacle' ? 10 : 100) }))) add(`„${cabinet.name}” zasłania ${OPENING_NAME[opening.kind]} na ścianie ${opening.wall}.`)
    }
  })
  for (const opening of openings) {
    if (opening.offset + opening.width > wallLength(room, opening.wall)) warnings.push({ cabinetId: null, message: `Zaznaczone ${opening.kind === 'window' ? 'okno' : opening.kind === 'door' ? 'drzwi' : 'miejsce'} wychodzi poza ścianę ${opening.wall}.` })
  }
  return warnings
}

const GRID = 10
const SNAP = 35

/** Przesunięcie trzyma się ściany, siatki 10 mm i krawędzi sąsiadów; z klawiszem Ctrl tylko ściany. */
export function snap(design: Design, cabinet: Cabinet, wanted: number, free: boolean): number {
  const limit = Math.max(0, wallLength(design.room, cabinet.wall) - cabinet.width)
  if (free) return Math.round(Math.min(limit, Math.max(0, wanted)))
  const edges = [0, limit]
  for (const other of design.cabinets) if (other.id !== cabinet.id && other.wall === cabinet.wall) edges.push(other.offset + other.width, other.offset - cabinet.width)
  const near = edges.filter((edge) => edge >= 0 && edge <= limit).sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted))[0]
  if (near !== undefined && Math.abs(near - wanted) <= SNAP) return near
  return Math.round(Math.min(limit, Math.max(0, wanted)) / GRID) * GRID
}

export type Push = 'left' | 'right' | 'up' | 'down'
/** Dosuwa szafkę do pierwszej przeszkody: sąsiada, ściany, podłogi albo sufitu. */
export function pushed(design: Design, cabinet: Cabinet, way: Push): Partial<Cabinet> {
  const level = way === 'up' || way === 'down'
  const limit = level ? design.room.height - cabinet.height : wallLength(design.room, cabinet.wall) - cabinet.width
  const at = level ? cabinet.elevation : cabinet.offset
  const forward = way === 'up' || way === 'right'
  let best = forward ? Math.max(at, limit) : 0
  for (const other of design.cabinets) {
    if (other.id === cabinet.id || other.wall !== cabinet.wall) continue
    const [from, to] = level ? [other.elevation, other.elevation + other.height] : [other.offset, other.offset + other.width]
    const size = level ? cabinet.height : cabinet.width
    // Przeszkodą jest tylko to, co stoi na drodze, a nie obok niej.
    const lane = level ? { ...cabinet, elevation: other.elevation, height: other.height } : { ...cabinet, offset: other.offset, width: other.width }
    if (!overlaps(boxOf(design.room, lane), boxOf(design.room, other))) continue
    if (forward && from >= at + size - 1) best = Math.min(best, from - size)
    if (!forward && to <= at + 1) best = Math.max(best, to)
  }
  return level ? { elevation: Math.max(0, best) } : { offset: Math.max(0, best) }
}
