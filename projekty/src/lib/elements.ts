import { board } from './catalog'
import { canCover, isStructure, itemCode, layoutSections, type Built, type Panel } from './build'
import { norm } from './formula'
import { additionSchema, type Addition, type AdditionKind, type CabinetShape, type Catalog, type Design } from './types'

/** Praca na elementach szafki: rozkładanie szablonu, wolne przestrzenie i nowe dodatki. */

const CODES: Record<AdditionKind, string> = { partition: 'przegroda', fixed: 'półka_stała', shelf: 'półka', doors: 'drzwi', drawers: 'szuflady', rail: 'drążek', board: 'formatka' }
export const CORE_CODES = ['bok_lewy', 'bok_prawy', 'wieniec_dolny', 'wieniec_górny', 'trawers_przedni', 'trawers_tylny', 'plecy']

export function freeCode(additions: Pick<Addition, 'code'>[], kind: AdditionKind): string {
  const taken = new Set(additions.map(({ code }) => norm(code)))
  for (let index = 1; ; index += 1) if (!taken.has(norm(`${CODES[kind]}_${index}`))) return `${CODES[kind]}_${index}`
}

export const newAddition = (additions: Addition[], data: Partial<Addition> & { kind: AdditionKind }, id: string = crypto.randomUUID()): Addition =>
  additionSchema.parse({
    id,
    code: freeCode(additions, data.kind),
    ...(data.kind === 'shelf' ? { setback: 20 } : {}),
    ...(data.kind === 'doors' || data.kind === 'drawers' ? { material: 'front' } : {}),
    ...data,
  })

const short = (value: number): string => String(Math.round(value * 10) / 10)
const line = (share: number, shares: number, shift: number): string => {
  if (share === 0) return short(shift)
  const base = share === shares ? 'wysokość' : `wysokość*${share}/${shares}`
  return Math.abs(shift) < 0.05 ? base : `${base} ${shift > 0 ? '+' : '-'} ${short(Math.abs(shift))}`
}

/** Zamienia podział z szablonu na osobne elementy, które dają dokładnie te same formatki. */
export function explode<T extends CabinetShape>(shape: T, design: Pick<Design, 'materials'>, catalog: Catalog, newId: () => string = () => crypto.randomUUID()): T {
  const { sections } = shape
  if (sections.length === 0 || shape.kind === 'panel' || shape.kind === 'front') return shape
  const thickness = board(catalog, shape.carcass ?? design.materials.carcass).thickness
  const { spans, dividers, problem } = layoutSections(shape, thickness)
  if (problem) return shape
  const additions = [...shape.additions]
  const put = (data: Partial<Addition> & { kind: AdditionKind }): Addition => {
    const next = newAddition(additions, data, newId())
    additions.push(next)
    return next
  }
  // Która część zapasu wysokości leży pod daną linią: dzięki temu formuła działa po zmianie wysokości.
  const flexible = sections.map(({ height }) => height === null)
  const shares = flexible.filter(Boolean).length
  const below = (index: number) => (shares ? flexible.slice(0, index).filter(Boolean).length : index === sections.length ? 1 : 0)
  const moved: Record<string, string> = {}
  type Edge = { ref: string; cover: 'auto' | 'full' | 'none' }
  const edges: Array<{ low: Edge; high: Edge }> = []
  let used = 0
  spans.forEach(({ from }, index) => {
    if (index === 0) return void edges.push({ low: { ref: 'wieniec_dolny', cover: 'auto' }, high: { ref: 'wieniec_dolny', cover: 'auto' } })
    const kinds = [sections[index - 1]!.kind, sections[index]!.kind]
    const share = below(index)
    const shift = from - (shares ? (share / shares) * shape.height : 0)
    if (kinds.includes('doors') && kinds.includes('drawers')) {
      const ref = line(share, shares, shift)
      return void edges.push({ low: { ref, cover: 'auto' }, high: { ref, cover: 'auto' } })
    }
    const bottom = dividers[used]!
    used += 1
    const fixed = put({ kind: 'fixed', gaps: line(share, shares, shift + bottom - from - thickness) })
    moved[`podzial:polka_stala:${used}`] = `${fixed.id}:polka_stala:1`
    const covers = bottom === from ? ['full', 'none'] as const : bottom === from - thickness ? ['none', 'full'] as const : ['auto', 'auto'] as const
    edges.push({ low: { ref: fixed.code, cover: covers[0] }, high: { ref: fixed.code, cover: covers[1] } })
  })
  edges.push({ low: { ref: 'wieniec_górny', cover: 'auto' }, high: { ref: 'wieniec_górny', cover: 'auto' } })
  sections.forEach((section, index) => {
    const [low, high] = [edges[index]!.low, edges[index + 1]!.high]
    const space = { bottom: low.ref, top: high.ref }
    const remap = (addition: Addition, slugs: string[]) => {
      for (const { key } of shape.edits) if (slugs.some((slug) => key.startsWith(`${section.id}:${slug}`))) moved[key] = key.replace(section.id, addition.id)
    }
    const slant = shape.blind > 0 ? (shape.blindSide === 'left' ? { left: 'ślepa' } : { right: 'szerokość - ślepa' }) : {}
    if ((section.kind === 'doors' || section.kind === 'open') && section.shelves > 0) remap(put({ kind: 'shelf', ...space, count: section.shelves }), ['polka'])
    if (section.rail && section.kind !== 'drawers') put({ kind: 'rail', ...space })
    if (section.kind === 'doors' && section.count > 0) {
      const start = section.cover && canCover(sections, index) ? edges[index - 1]!.low : low
      remap(put({ kind: 'doors', ...slant, bottom: start.ref, top: high.ref, count: section.count, hinge: shape.blind > 0 && (section.hinge === 'left' || section.hinge === 'right') ? (shape.blindSide === 'left' ? 'right' : 'left') : section.hinge, covers: { left: 'auto', right: 'auto', bottom: start.cover, top: high.cover } }), ['drzwi', 'klapa', 'front_wysuwany'])
    }
    if (section.kind === 'drawers' && section.count > 0) remap(put({ kind: 'drawers', ...space, count: section.count, covers: { left: 'auto', right: 'auto', bottom: low.cover, top: high.cover } }), ['front_szuflady', 'bok_szuflady', 'przod_szuflady', 'tyl_szuflady', 'dno_szuflady'])
  })
  return { ...shape, sections: [], additions, edits: shape.edits.map((edit) => ({ ...edit, key: moved[edit.key] ?? edit.key })) }
}

export type Space = { key: string; left: string; right: string; bottom: string; top: string; x: [number, number]; y: [number, number] }

/** Wolne przestrzenie między bokami, przegrodami i półkami stałymi, patrząc od frontu. */
export function spacesOf(built: Pick<Built, 'panels' | 'hidden'>, shape: Pick<CabinetShape, 'width' | 'height'>): Space[] {
  const walls = [...built.panels, ...built.hidden].filter((panel) => panel.code && panel.code !== 'trawers_tylny' && isStructure(panel) && panel.face[2] === 0)
  const lines = (axis: 0 | 1, size: number) => [...new Set([0, size, ...walls.flatMap((panel) => [panel.position[axis], panel.position[axis] + panel.size[axis]])])].filter((value) => value >= 0 && value <= size).sort((a, b) => a - b)
  const xs = lines(0, shape.width)
  const ys = lines(1, shape.height)
  const inside = (panel: Panel, axis: 0 | 1, value: number) => value > panel.position[axis] && value < panel.position[axis] + panel.size[axis]
  const end = (panel: Panel, axis: 0 | 1) => panel.position[axis] + panel.size[axis]
  const found = new Map<string, Space>()
  for (let i = 0; i < xs.length - 1; i += 1) {
    for (let j = 0; j < ys.length - 1; j += 1) {
      const x = (xs[i]! + xs[i + 1]!) / 2
      const y = (ys[j]! + ys[j + 1]!) / 2
      if (walls.some((panel) => inside(panel, 0, x) && inside(panel, 1, y))) continue
      const pick = (items: Panel[], value: (panel: Panel) => number) => items.reduce<Panel | null>((best, panel) => (!best || value(panel) > value(best) ? panel : best), null)
      const upright = walls.filter((panel) => panel.face[0] && inside(panel, 1, y))
      const level = walls.filter((panel) => panel.face[1] && inside(panel, 0, x))
      const left = pick(upright.filter((panel) => end(panel, 0) <= x), (panel) => end(panel, 0))
      const right = pick(upright.filter((panel) => panel.position[0] >= x), (panel) => -panel.position[0])
      const bottom = pick(level.filter((panel) => end(panel, 1) <= y), (panel) => end(panel, 1))
      const top = pick(level.filter((panel) => panel.position[1] >= y), (panel) => -panel.position[1])
      if (!left || !right || !bottom || !top) continue
      const topCode = top.code === 'trawers_przedni' ? 'wieniec_górny' : top.code
      const key = [left.code, right.code, bottom.code, topCode].join('|')
      if (!found.has(key)) found.set(key, { key, left: left.code, right: right.code, bottom: bottom.code, top: topCode, x: [end(left, 0), right.position[0]], y: [end(bottom, 1), top.position[1]] })
    }
  }
  // Płyta wisząca pośrodku nie zamyka przestrzeni, ale nie może też w niej leżeć.
  const free = [...found.values()].filter((space) => !walls.some((panel) => ([['x', 0], ['y', 1]] as const).every(([key, axis]) => panel.position[axis] < space[key][1] - 1 && end(panel, axis) > space[key][0] + 1)))
  return free.length > 0 ? free : [...found.values()]
}

/** Zmiana nazwy elementu w formułach zmienia ją wszędzie, gdzie jest użyta. */
export function renameCode<T extends Pick<CabinetShape, 'additions' | 'variables'>>(shape: T, id: string, wanted: string): T | string {
  const code = wanted.trim().replace(/\s+/g, '_')
  const own = shape.additions.find((item) => item.id === id)
  if (!own || code === own.code) return shape
  if (!/^\p{L}[\p{L}\p{N}_]*$/u.test(code)) return 'Nazwa w formułach może mieć tylko litery, cyfry i podkreślnik, a zaczyna się od litery.'
  const taken = new Set([...CORE_CODES, ...shape.additions.filter((item) => item.id !== id).flatMap((item) => Array.from({ length: item.count }, (_, index) => itemCode(item.code, index)))].map(norm))
  if (Array.from({ length: own.count }, (_, index) => norm(itemCode(code, index))).some((item) => taken.has(item))) return `Element „${code}” już jest w tej szafce.`
  const names = new Map(Array.from({ length: own.count }, (_, index) => [norm(itemCode(own.code, index)), itemCode(code, index)]))
  const swap = (formula: string) => formula.replace(/[\p{L}_][\p{L}\p{N}_]*/gu, (word, at: number) => (formula[at - 1] === '.' ? word : (names.get(norm(word)) ?? word)))
  return {
    ...shape,
    variables: shape.variables.map((item) => ({ ...item, value: swap(item.value) })),
    additions: shape.additions.map((item) => ({ ...item, ...Object.fromEntries((['left', 'right', 'bottom', 'top', 'gaps', 'x', 'y', 'z', 'length', 'width'] as const).map((key) => [key, swap(item[key])])), code: item.id === id ? code : item.code })),
  }
}

/** Kto korzysta z tego elementu; nie wolno go usunąć po cichu. */
export function dependents(shape: Pick<CabinetShape, 'additions'>, id: string): Addition[] {
  const own = shape.additions.find((item) => item.id === id)
  if (!own) return []
  const names = new Set(Array.from({ length: own.count }, (_, index) => norm(itemCode(own.code, index))))
  const uses = (formula: string) => (formula.match(/[\p{L}_][\p{L}\p{N}_]*/gu) ?? []).some((word) => names.has(norm(word)))
  return shape.additions.filter((item) => item.id !== id && (item.kind === 'board' ? [item.x, item.y, item.z, item.length, item.width] : [item.left, item.right, item.bottom, item.top, item.gaps]).some(uses))
}
