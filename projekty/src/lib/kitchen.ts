import type { Brief, Item, Module } from './brief'
import { MODULES } from './brief'
import { board, emptyDesign } from './catalog'
import { buildReport } from './cutlist'
import { template } from './library'
import type { Cabinet, CabinetShape, Catalog, Design, Opening, Section, Wall } from './types'

/**
 * Automat do kuchni: z założeń układa szafki co do milimetra, ocenia wiele układów i wybiera najlepsze.
 * Ciąg opisujemy od lewej do prawej, stojąc przodem do ściany. Narożnik zawsze należy do głównej ściany A.
 */

type LegKey = 'A' | 'left' | 'right' | 'back' | 'island'
type Kind = Module | 'naroznik' | 'blenda'
type Piece = { kind: Kind; width: number; from: number; side?: 'left' | 'right' }
type Leg = { key: LegKey; length: number; /** Miejsce zajęte przez róg głównej ściany. */ skip: { left: number; right: number }; corner: { left: boolean; right: boolean }; pieces: Piece[] }
type Rows = Partial<Record<LegKey, Item[]>>

export type Check = { ok: boolean; text: string }
export type Plan = { design: Design; title: string; checks: Check[]; /** Kolizje i szafki nie do wykonania; powinno ich być zero. */ problems: string[]; notes: string[]; /** Opis dla AI i do podglądu: co po kolei stoi na każdej ścianie. */ rows: Array<{ label: string; items: string[] }>; cost: number }
export type Planned = { plans: Plan[]; tried: number; notes: string[] }

const CORNER = 600
const FILLER = 60
const UPPER_BLIND = 370
const FRONT = 18
const TALL: Kind[] = ['lodowka', 'piekarnik', 'spizarnia']
const FLEX: Kind[] = ['szuflady', 'drzwi']
export const LEG_LABEL: Record<LegKey, string> = { A: 'Główna ściana', left: 'Lewa ściana', right: 'Prawa ściana', back: 'Naprzeciw', island: 'Wyspa' }
const WALL_OF: Record<LegKey, Wall> = { A: 'A', left: 'D', right: 'B', back: 'C', island: 'C' }
const NAME: Record<Kind, string> = { ...MODULES, naroznik: 'Narożna', blenda: 'Blenda' }

const legLengths = (brief: Brief): Partial<Record<LegKey, number>> => ({
  A: brief.lengthA,
  ...((brief.layout === 'L-lewa' || brief.layout === 'U') && { left: brief.lengthLeft }),
  ...((brief.layout === 'L-prawa' || brief.layout === 'U') && { right: brief.lengthRight }),
  ...(brief.layout === 'dwurzedowa' && { back: brief.lengthBack }),
  ...(brief.island && brief.layout !== 'dwurzedowa' && { island: brief.island }),
})

// ─── Szerokości ─────────────────────────────────────────────────────────────

const below = (wanted: number, ...rest: number[]): number[] => [wanted, ...rest.filter((width) => width < wanted)]
function widthsOf({ kind, width }: { kind: Kind; width: number | null }, brief: Brief): number[] {
  if (kind === 'zmywarka') return width === 450 || brief.dishwasher === 450 ? [450] : [600, 450]
  if (kind === 'zlew') return below(width ?? brief.sink, 800, 600, 500, 450)
  // Piekarnik pod płytą ma zawsze 600 mm.
  if (kind === 'plyta') return brief.oven === 'pod-plyta' ? [600] : below(width ?? brief.hob, 800, 700, 600)
  if (kind === 'lodowka') return brief.fridge === 'wolnostojaca' ? below(width ?? 650, 620) : [600]
  if (kind === 'piekarnik' || kind === 'mikrofala') return [600]
  if (kind === 'naroznik') return [1100, 1050, 1000]
  if (kind === 'spizarnia') return below(width ?? 600, 500, 450, 400, 300)
  if (kind === 'cargo') return below(width ?? 300, 200, 150)
  if (kind === 'kosz') return below(width ?? 450, 400, 300)
  if (kind === 'otwarta') return below(width ?? 300, 200, 150)
  return below(width ?? 600, 900, 800, 600, 500, 450, 400, 300)
}

type Slot = { kind: Kind; options: number[]; at: number; flex: boolean; min: number }
type Fitted = { pieces: Array<Omit<Piece, 'from'>>; notes: string[]; dropped: Kind[] }

const step = (value: number): number => Math.floor(value / 50) * 50

/** Dobiera szerokości tak, żeby ciąg wypełnił miejsce co do milimetra. `null`, gdy się nie da. */
function fit(items: Array<{ kind: Kind; width: number | null; side?: 'left' | 'right' }>, length: number, brief: Brief, target: number | null): Fitted | null {
  const notes: string[] = []
  const dropped: Kind[] = []
  let slots: Array<Slot & { side?: 'left' | 'right' }> = items.map((item) => ({ kind: item.kind, options: widthsOf(item, brief), at: 0, flex: FLEX.includes(item.kind) && item.width === null, min: 0, ...(item.side && { side: item.side }) }))
  const minimum = () => {
    slots.forEach((slot, index) => {
      if (!slot.flex) return
      const near = (way: -1 | 1) => slots[index + way]?.kind
      const around = [near(-1), near(1)]
      slot.min = around.includes('plyta') && around.includes('zlew') ? 400 : around.includes('plyta') ? 300 : 0
    })
  }
  const widthOf = (slot: Slot) => (slot.flex ? slot.min : slot.options[slot.at]!)
  const total = () => slots.reduce((sum, slot) => sum + widthOf(slot), 0)
  const SHRINK: Kind[] = ['kosz', 'otwarta', 'spizarnia', 'cargo', 'plyta', 'zlew', 'szuflady', 'drzwi', 'naroznik', 'lodowka', 'zmywarka']
  const DROP: Kind[] = ['otwarta', 'kosz', 'cargo', 'drzwi', 'szuflady', 'spizarnia', 'mikrofala', 'zmywarka', 'piekarnik', 'lodowka']
  minimum()
  while (total() > length) {
    const smaller = SHRINK.map((kind) => slots.find((slot) => slot.kind === kind && !slot.flex && slot.at < slot.options.length - 1)).find(Boolean)
    if (smaller) {
      smaller.at += 1
      continue
    }
    const tight = slots.find((slot) => slot.flex && slot.min > 0)
    if (tight) {
      slots.forEach((slot) => (slot.min = 0))
      continue
    }
    const kind = DROP.find((value) => slots.some((slot) => slot.kind === value && !slot.flex))
    if (!kind) return null
    slots = slots.filter((slot) => slot !== slots.find((entry) => entry.kind === kind && !entry.flex))
    dropped.push(kind)
  }
  for (const slot of slots) {
    const first = slot.options[0]!
    if (!slot.flex && slot.at > 0 && slot.kind !== 'naroznik') notes.push(`${NAME[slot.kind]}: ${widthOf(slot)} mm zamiast ${first} mm, bo ciąg jest za krótki.`)
  }
  let rest = length - total()
  // Zostało miejsce, a nie ma czym go wypełnić: dokładamy szafkę tam, gdzie najbardziej przyda się blat.
  if (rest >= 150 && !slots.some(({ flex }) => flex)) {
    const spots = slots.map((_, index) => index + 1).concat(0)
    const worth = (index: number) => {
      const [a, b] = [slots[index - 1]?.kind, slots[index]?.kind]
      if ((a && TALL.includes(a) && !b) || (b && TALL.includes(b) && !a) || (!a && b === 'naroznik') || (a === 'naroznik' && !b)) return -2
      if (TALL.includes(a!) && TALL.includes(b!)) return -3
      if ((a === 'zmywarka' && b === 'zlew') || (a === 'zlew' && b === 'zmywarka')) return -1
      return (a === 'plyta' ? 2 : 0) + (b === 'plyta' ? 2 : 0) + (a === 'zlew' ? 1 : 0) + (b === 'zlew' ? 1 : 0)
    }
    const spot = spots.sort((a, b) => worth(b) - worth(a))[0]!
    slots.splice(spot, 0, { kind: brief.lower === 'szuflady' ? 'szuflady' : 'drzwi', options: [600], at: 0, flex: true, min: 0 })
  }
  const flexible = slots.filter(({ flex }) => flex)
  const share = new Map<Slot, number>(flexible.map((slot) => [slot, slot.min]))
  const add = (slot: Slot, value: number) => {
    share.set(slot, share.get(slot)! + value)
    rest -= value
  }
  // Najpierw każda szafka dostaje rozsądne minimum, potem dzielimy resztę.
  const use = (slot: Slot) => [-1, 1].reduce((sum, way) => sum + (slots[slots.indexOf(slot) + way]?.kind === 'zlew' ? 2 : TALL.includes(slots[slots.indexOf(slot) + way]?.kind ?? 'zlew') ? 1 : 0), 0)
  for (const slot of [...flexible].sort((a, b) => b.min - a.min || use(b) - use(a))) if (share.get(slot)! < 300 && rest >= 300 - share.get(slot)!) add(slot, 300 - share.get(slot)!)
  const alive = flexible.filter((slot) => share.get(slot)! > 0)
  if (alive.length > 0 && rest > 0) {
    const sink = slots.findIndex(({ kind }) => kind === 'zlew')
    const [before, after] = [alive.filter((slot) => slots.indexOf(slot) < sink), alive.filter((slot) => slots.indexOf(slot) > sink)]
    const spread = (list: Slot[], amount: number) => {
      const weights = list.map((slot) => (slot.min >= 400 ? 2 : 1))
      const sum = weights.reduce((a, b) => a + b, 0)
      list.forEach((slot, index) => index < list.length - 1 && add(slot, Math.max(0, step(share.get(slot)! + (amount * weights[index]!) / sum) - share.get(slot)!)))
    }
    if (target !== null && sink >= 0 && before.length > 0 && after.length > 0) {
      // Zlew możliwie na środku okna.
      const now = slots.slice(0, sink).reduce((sum, slot) => sum + (slot.flex ? (share.get(slot) ?? 0) : widthOf(slot)), 0)
      const left = Math.min(rest, Math.max(0, Math.round((target - widthOf(slots[sink]!) / 2 - now) / 10) * 10))
      const start = rest
      spread(before, left)
      add(before[before.length - 1]!, Math.max(0, left - (start - rest)))
      const right = rest
      spread(after, right)
    } else spread(alive, rest)
    const biggest = target !== null && after.length > 0 ? after[after.length - 1]! : alive[alive.length - 1]!
    if (rest > 0) add(biggest, rest)
  }
  const pieces: Fitted['pieces'] = []
  for (const slot of slots) {
    if (!slot.flex) {
      pieces.push({ kind: slot.kind, width: widthOf(slot), ...(slot.side && { side: slot.side }) })
      continue
    }
    const wide = share.get(slot)!
    if (wide < 300) continue
    const count = Math.ceil(wide / 900)
    let left = wide
    for (let index = 0; index < count; index += 1) {
      const width = index === count - 1 ? left : step(wide / count)
      pieces.push({ kind: slot.kind, width })
      left -= width
    }
  }
  if (rest > 0) {
    // Resztka: poszerza narożną, staje się wąskim cargo, a najmniejszą zasłania blenda przy ścianie.
    const corner = pieces.find(({ kind, width }) => kind === 'naroznik' && width + rest <= 1200)
    const narrow = pieces.find(({ kind, width }) => ['cargo', 'szuflady', 'drzwi', 'otwarta'].includes(kind) && width + rest <= (kind === 'cargo' ? 400 : 900))
    const wider = corner ?? narrow
    if (wider) wider.width += rest
    else if (rest >= 150) {
      const hob = pieces.findIndex(({ kind }) => kind === 'plyta')
      const spot = hob >= 0 ? hob : pieces.findIndex(({ kind }) => !TALL.includes(kind))
      pieces.splice(Math.max(0, spot), 0, { kind: 'cargo', width: rest })
    } else if (rest >= 20) {
      const last = pieces[pieces.length - 1]
      if (last && !TALL.includes(last.kind) && last.kind !== 'naroznik') pieces.push({ kind: 'blenda', width: rest })
      else pieces.unshift({ kind: 'blenda', width: rest })
    } else notes.push(`Zostaje ${rest} mm luzu montażowego przy ścianie.`)
  }
  return { pieces, notes, dropped }
}

// ─── Układy ─────────────────────────────────────────────────────────────────

const I = (kind: Module, width: number | null = null): Item => ({ kind, width })

/** Wszystkie sensowne kolejności sprzętów. Układ z rogiem po lewej to lustro układu z rogiem po prawej. */
function arrangements(brief: Brief): Rows[] {
  const byHob = I(brief.lower === 'drzwi' ? 'drzwi' : 'szuflady')
  const free = I(brief.lower === 'szuflady' ? 'szuflady' : 'drzwi')
  const talls = [...(brief.fridge !== 'brak' ? [I('lodowka')] : []), ...(brief.oven === 'slupek' ? [I('piekarnik')] : []), ...(brief.pantry ? [I('spizarnia')] : [])]
  const onIsland = brief.island && brief.layout !== 'dwurzedowa' ? brief.islandWith : 'szuflady'
  const spare = brief.microwave && brief.oven !== 'slupek' ? [I('mikrofala')] : []
  const sinks: Item[][] = onIsland === 'zlew' ? [[]] : brief.dishwasher ? [[I('zmywarka'), I('zlew')], [I('zlew'), I('zmywarka')]] : [[I('zlew')]]
  const hob: Item[] = onIsland === 'plyta' ? [] : [...(brief.cargo ? [I('cargo')] : []), I('plyta')]
  const line = (...groups: Item[][]): Item[] => {
    const filled = groups.filter((group) => group.length > 0)
    const near = (group: Item[] | undefined) => group?.some(({ kind }) => kind === 'plyta')
    return [near(filled[0]) ? byHob : free, ...filled.flatMap((group, index) => [...group, near(group) || near(filled[index + 1]) ? byHob : free])]
  }
  const flip = (row: Item[]) => [...row].reverse()
  const result: Rows[] = []
  const island: Rows = brief.island && brief.layout !== 'dwurzedowa' ? { island: onIsland === 'szuflady' ? [I('szuflady')] : [byHob, I(onIsland), byHob] } : {}
  for (const sink of sinks) {
    const orders: Array<[Item[], Item[]]> = [[sink, hob], [hob, sink]]
    if (brief.layout === 'prosta' || brief.layout === 'dwurzedowa') {
      const lines = [line(sink, hob), line(hob, sink)]
      if (brief.layout === 'prosta') for (const row of lines) result.push({ A: [...talls, ...spare, ...row] }, { A: [...row, ...spare, ...flip(talls)] })
      else {
        for (const row of lines) result.push({ A: row, back: [...talls, ...spare, free] }, { A: row, back: [free, ...spare, ...flip(talls)] }, { A: [...talls, ...row], back: [free, ...spare] }, { A: [...row, ...flip(talls)], back: [free, ...spare] })
        for (const [a, b] of orders) result.push({ A: line(a), back: [...talls, ...spare, ...line(b)] }, { A: line(a), back: [...line(b), ...spare, ...flip(talls)] }, { A: [...talls, ...line(a)], back: [...line(b), ...spare] }, { A: [...line(a), ...flip(talls)], back: [...line(b), ...spare] })
      }
    } else if (brief.layout === 'U') {
      // Trzeci wariant zostawia główną ścianę wolną: zlew i płyta stoją naprzeciw siebie.
      const triples: Array<[Item[], Item[], Item[]]> = [...orders.map(([a, b]): [Item[], Item[], Item[]] => [a, b, []]), [[], sink, hob]]
      for (const [a, b, c] of triples) for (const end of ['left', 'right'] as const) for (const side of ['left', 'right'] as const) {
        const legs = { left: line(side === 'left' ? b : c), right: line(side === 'right' ? b : c) }
        result.push({ A: line(a), left: end === 'left' ? [...talls, ...spare, ...legs.left] : [...spare, ...legs.left], right: end === 'right' ? [...legs.right, ...flip(talls)] : legs.right })
      }
    } else {
      const combos: Array<[Item[], Item[]]> = [[line(sink), line(hob)], [line(hob), line(sink)], [line(sink, hob), line()], [line(hob, sink), line()], [line(), line(sink, hob)], [line(), line(hob, sink)]]
      for (const [a, leg] of combos) for (const row of [{ A: [...talls, ...spare, ...a], right: leg }, { A: [...spare, ...a], right: [...leg, ...flip(talls)] }]) result.push(brief.layout === 'L-prawa' ? row : { A: flip(row.A), left: flip(row.right) })
    }
  }
  return result.map((rows) => ({ ...rows, ...island }))
}

function legsFor(rows: Rows, brief: Brief): { legs: Leg[]; notes: string[]; dropped: Kind[] } | null {
  const lengths = legLengths(brief)
  const notes: string[] = []
  const dropped: Kind[] = []
  const legs: Leg[] = []
  for (const [key, length] of Object.entries(lengths) as Array<[LegKey, number]>) {
    const corner = { left: key === 'A' && 'left' in lengths, right: key === 'A' && 'right' in lengths }
    const skip = { left: key === 'right' ? CORNER : key === 'island' ? FRONT : 0, right: key === 'left' ? CORNER : key === 'island' ? FRONT : 0 }
    const items: Array<{ kind: Kind; width: number | null; side?: 'left' | 'right' }> = [...(corner.left ? [{ kind: 'naroznik' as const, width: null, side: 'left' as const }] : []), ...(rows[key] ?? [I('drzwi')]), ...(corner.right ? [{ kind: 'naroznik' as const, width: null, side: 'right' as const }] : [])]
    const window = brief.window && (key === 'A' ? brief.window.wall === 'A' : key === 'left' ? brief.window.wall === 'lewa' : key === 'right' && brief.window.wall === 'prawa') ? brief.window : null
    const center = window ? (key === 'left' ? length - window.from - window.width / 2 : window.from + window.width / 2) - skip.left : null
    const fitted = fit(items, length - skip.left - skip.right, brief, center)
    if (!fitted) return null
    notes.push(...fitted.notes.map((note) => (Object.keys(lengths).length > 1 ? `${LEG_LABEL[key]}: ${note}` : note)))
    dropped.push(...fitted.dropped)
    let from = skip.left
    legs.push({ key, length, skip, corner, pieces: fitted.pieces.map((piece) => ({ ...piece, from: (from += piece.width) - piece.width })) })
  }
  return { legs, notes, dropped }
}

// ─── Ocena ──────────────────────────────────────────────────────────────────

const end = ({ from, width }: Piece): number => from + width
const windowOn = (leg: Leg, brief: Brief): { from: number; to: number } | null => {
  const { window } = brief
  if (!window || { A: 'A', left: 'lewa', right: 'prawa', back: '', island: '' }[leg.key] !== window.wall) return null
  const from = leg.key === 'left' ? leg.length - window.from - window.width : window.from
  return { from, to: from + window.width }
}

type Judged = Check & { cost: number }
/** Zasady ergonomii. Ten sam wynik służy do wyboru układu i pokazania go właścicielowi. */
function judge(legs: Leg[], dropped: Kind[], brief: Brief): Judged[] {
  const list: Judged[] = []
  const rule = (ok: boolean, good: string, bad: string, cost: number) => list.push({ ok, text: ok ? good : bad, cost: ok ? 0 : cost })
  const find = (kind: Kind) => legs.flatMap((leg) => leg.pieces.map((piece, index) => ({ leg, piece, index }))).find((item) => item.piece.kind === kind)
  const [sink, hob, washer] = [find('zlew'), find('plyta'), find('zmywarka')]
  for (const kind of new Set(dropped)) list.push({ ok: false, text: `Nie zmieści się: ${NAME[kind].toLowerCase()}. Wydłuż ciąg albo zrezygnuj z innego sprzętu.`, cost: 60 })
  if (!sink) list.push({ ok: false, text: 'W układzie nie ma zlewu.', cost: 60 })
  if (!hob) list.push({ ok: false, text: 'W układzie nie ma płyty.', cost: 60 })
  if (sink && hob && sink.leg === hob.leg) {
    const space = Math.max(hob.piece.from - end(sink.piece), sink.piece.from - end(hob.piece))
    rule(space >= 400, `Między zlewem a płytą jest ${space} mm blatu.`, `Między zlewem a płytą jest tylko ${space} mm blatu, a potrzeba co najmniej 400 mm.`, space >= 300 ? 15 : 40)
  }
  if (hob) {
    const { leg, piece } = hob
    const row = leg.pieces
    const stop = (way: 'left' | 'right') => {
      const walls = way === 'left' ? row.filter((item) => TALL.includes(item.kind) && end(item) <= piece.from).map(end) : row.filter((item) => TALL.includes(item.kind) && item.from >= end(piece)).map(({ from }) => from)
      return way === 'left' ? piece.from - Math.max(0, ...walls) : Math.min(leg.length, ...walls) - end(piece)
    }
    const space = Math.min(stop('left'), stop('right'))
    rule(space >= 300, `Obok płyty jest z każdej strony co najmniej ${space} mm blatu.`, `Płyta stoi ${space} mm od ściany lub słupka, a powinna co najmniej 300 mm.`, space >= 150 ? 20 : 45)
    const glass = windowOn(leg, brief)
    if (glass) rule(piece.from >= glass.to || end(piece) <= glass.from, 'Płyta nie stoi pod oknem.', 'Płyta stoi pod oknem, więc nie ma miejsca na okap.', 35)
  }
  if (washer) {
    const beside = Boolean(sink && sink.leg === washer.leg && (end(washer.piece) === sink.piece.from || end(sink.piece) === washer.piece.from))
    rule(beside, 'Zmywarka stoi zaraz przy zlewie.', 'Zmywarka nie stoi przy zlewie.', 30)
    const { leg, index } = washer
    const corner = leg.pieces[index - 1]?.kind === 'naroznik' || leg.pieces[index + 1]?.kind === 'naroznik' || (index === 0 && leg.key === 'right') || (index === leg.pieces.length - 1 && leg.key === 'left')
    rule(!corner, 'Drzwi zmywarki otwierają się swobodnie.', 'Zmywarka stoi przy samym rogu: otwarte drzwi zasłonią sąsiednie szafki.', 14)
  }
  let longest = 0
  for (const { pieces } of legs) {
    let run = 0
    for (const { kind, width } of pieces) longest = Math.max(longest, (run = kind === 'zlew' || kind === 'plyta' || TALL.includes(kind) ? 0 : run + width))
  }
  rule(longest >= 800, `Najdłuższy wolny kawałek blatu ma ${longest} mm.`, `Najdłuższy wolny kawałek blatu ma tylko ${longest} mm, a wygodnie pracuje się na co najmniej 800 mm.`, longest >= 600 ? 12 : 25)
  for (const leg of legs) {
    const glass = windowOn(leg, brief)
    if (glass) {
      const tall = leg.pieces.some((piece) => TALL.includes(piece.kind) && piece.from < glass.to && end(piece) > glass.from)
      if (tall) list.push({ ok: false, text: 'Wysoki słupek zasłania okno.', cost: 100 })
      if (sink?.leg === leg) {
        const middle = sink.piece.from + sink.piece.width / 2
        rule(middle >= glass.from && middle <= glass.to, 'Zlew jest pod oknem.', 'Zlew nie wypada pod oknem.', 8)
      } else list.push({ ok: true, text: '', cost: 5 })
    }
    leg.pieces.forEach((piece, index) => {
      if (!TALL.includes(piece.kind)) return
      const low = (item: Piece | undefined) => item && !TALL.includes(item.kind)
      if (low(leg.pieces[index - 1]) && low(leg.pieces[index + 1])) list.push({ ok: false, text: `${NAME[piece.kind]} dzieli blat na dwie części.`, cost: 40 })
      // Słupek przy rogu odcina narożnik od reszty blatu.
      if (leg.pieces[index - 1]?.kind === 'naroznik' || leg.pieces[index + 1]?.kind === 'naroznik' || (leg.key === 'right' && index === 0) || (leg.key === 'left' && index === leg.pieces.length - 1)) list.push({ ok: true, text: '', cost: 22 })
      if (piece.kind === 'lodowka' && brief.talls !== 'auto') {
        const side = leg.key === 'left' ? 'lewa' : leg.key === 'right' ? 'prawa' : (piece.from + piece.width / 2 < leg.length / 2) === (leg.key !== 'back') ? 'lewa' : 'prawa'
        rule(side === brief.talls, `Lodówka stoi po stronie, o którą prosisz.`, 'Lodówka nie stoi po stronie, o którą prosisz.', 80)
      }
    })
    for (const { kind, width } of leg.pieces) if (kind === 'blenda' || (FLEX.includes(kind) && width < 400)) list.push({ ok: true, text: '', cost: kind === 'blenda' ? 5 : 2 })
  }
  const base = legs.flatMap(({ pieces }) => pieces)
  if (brief.lower !== 'drzwi' && !base.some(({ kind }) => kind === 'szuflady')) list.push({ ok: false, text: 'Nie zmieściła się żadna szafka z szufladami.', cost: 12 })
  return list
}

// ─── Szafki ─────────────────────────────────────────────────────────────────

type Cell = { from: number; to: number; hood: boolean; corner?: 'left' | 'right' }

/** Podział szafek górnych idzie za dolnymi, żeby pionowe linie frontów się zgadzały. */
function upperCells(leg: Leg, brief: Brief, elevation: number, joined: { left: boolean; right: boolean }): Cell[] {
  const glass = windowOn(leg, brief)
  const blocked = glass && brief.window!.sill + brief.window!.height > elevation ? glass : null
  const first = leg.key === 'right' ? UPPER_BLIND : 0
  const last = leg.key === 'left' ? leg.length - UPPER_BLIND : leg.length
  const segments: Cell[][] = []
  let open: Cell[] | null = null
  const push = (cell: Cell) => {
    if (cell.to - cell.from < 1) return
    if (!open) segments.push((open = []))
    open.push(cell)
  }
  const cells = leg.pieces.flatMap((piece, index): Array<Cell & { tall: boolean }> => {
    const from = index === 0 ? first : piece.from
    const to = index === leg.pieces.length - 1 ? last : end(piece)
    const tall = TALL.includes(piece.kind)
    if (tall) return [...(piece.from > from ? [{ from, to: piece.from, hood: false, tall: false }] : []), { from: piece.from, to: end(piece), hood: false, tall }, ...(end(piece) < to ? [{ from: end(piece), to, hood: false, tall: false }] : [])]
    const side = piece.side
    if (piece.kind === 'naroznik' && side && joined[side]) return side === 'left' ? [{ from, to: to - 300, hood: false, tall, corner: side }, { from: to - 300, to, hood: false, tall }] : [{ from, to: from + 300, hood: false, tall }, { from: from + 300, to, hood: false, tall, corner: side }]
    if (piece.kind === 'plyta' && brief.hood) return [{ from, to: piece.from, hood: false, tall }, { from: piece.from, to: end(piece), hood: true, tall }, { from: end(piece), to, hood: false, tall }].filter((cell) => cell.to > cell.from)
    return [{ from, to, hood: false, tall }]
  })
  for (const { tall, ...cell } of cells) {
    if (tall) {
      open = null
      continue
    }
    if (blocked && cell.from < blocked.to && cell.to > blocked.from) {
      if (cell.from < blocked.from && cell.corner !== 'right') push({ ...cell, to: blocked.from, hood: false })
      open = null
      if (cell.to > blocked.to && cell.corner !== 'left') push({ ...cell, from: blocked.to, hood: false })
      continue
    }
    push(cell)
  }
  return segments.flatMap((list) => {
    // Wąskie resztki łączymy z mniejszym sąsiadem.
    for (let index = list.findIndex((cell) => !cell.hood && !cell.corner && cell.to - cell.from < 300); index >= 0; ) {
      const cell = list[index]!
      const size = (item: Cell) => item.to - item.from
      const near = [list[index - 1], list[index + 1]].filter((item): item is Cell => Boolean(item && !item.hood && !item.corner && size(item) + size(cell) <= 900)).sort((a, b) => size(a) - size(b))[0]
      if (near) {
        near.from = Math.min(near.from, cell.from)
        near.to = Math.max(near.to, cell.to)
        list.splice(index, 1)
      }
      const after = near ? 0 : index + 1
      const next = list.slice(after).findIndex((item) => !item.hood && !item.corner && item.to - item.from < 300)
      index = next < 0 ? -1 : next + after
    }
    return list
  }).flatMap((cell) => {
    const width = cell.to - cell.from
    if (cell.corner) return width >= UPPER_BLIND + 300 && width <= UPPER_BLIND + 600 ? [cell] : []
    if (width < 150) return []
    const count = Math.ceil(width / 900)
    return Array.from({ length: count }, (_, index) => ({ ...cell, from: cell.from + (index === 0 ? 0 : step(width / count) * index), to: index === count - 1 ? cell.to : cell.from + step(width / count) * (index + 1) }))
  })
}

const shelvesIn = (shape: CabinetShape, height: number): Section[] => {
  const doors = shape.sections.filter(({ kind }) => kind === 'doors' || kind === 'open').length
  return shape.sections.map((section) => ((section.kind === 'doors' || section.kind === 'open') && section.shelves > 0 && doors === 1 ? { ...section, shelves: height < 420 ? 0 : height < 520 ? 1 : height < 800 ? 2 : 3 } : section))
}

function assemble(legs: Leg[], brief: Brief, catalog: Catalog): { design: Design; notes: string[]; rows: Plan['rows'] } {
  const notes: string[] = []
  const known = (id: string | null, use: 'board' | 'worktop') => (id && catalog.boards.some((item) => item.id === id && item.use === use) ? id : null)
  const start = emptyDesign(catalog)
  const materials = { ...start.materials, front: known(brief.front, 'board') ?? start.materials.front, carcass: known(brief.body, 'board') ?? start.materials.carcass, worktop: known(brief.top, 'worktop') ?? start.materials.worktop }
  const upperFront = known(brief.frontUpper, 'board')
  const has = (key: LegKey) => legs.find((leg) => leg.key === key)
  const width = Math.max(brief.lengthA, has('back')?.length ?? 0)
  const need = has('island') ? 3100 : has('back') ? 2400 : 2000
  const depth = Math.max(need, brief.roomDepth ?? 0, has('left')?.length ?? 0, has('right')?.length ?? 0)
  const room = { width, depth, height: Math.max(2600, brief.height) }
  if (brief.roomDepth && brief.roomDepth < need) notes.push(`${has('island') ? 'Wyspa' : 'Drugi ciąg'} potrzebuje co najmniej ${need} mm od ściany do ściany, żeby zostało przejście. Podane jest ${brief.roomDepth} mm.`)

  const cabinets: Cabinet[] = []
  const openings: Opening[] = []
  const place = (leg: Leg, key: string, from: number, data: Partial<Cabinet>) => {
    const { shape } = template(key)!
    const height = data.height ?? shape.height
    const offset = from + (leg.key === 'left' ? depth - leg.length : leg.key === 'island' ? width - islandStart(brief) - leg.length : 0)
    cabinets.push({ ...shape, sections: shelvesIn(shape, height), id: `k${cabinets.length + 1}`, wall: WALL_OF[leg.key], offset, gap: 0, ...data })
  }

  const slab = board(catalog, materials.worktop, 'worktop').thickness
  const low = brief.worktop - slab - 100
  const tall = brief.height - 100
  // Słupek wyższy niż 2300 mm trudno wnieść i postawić, dlatego górę robi osobna nadstawka.
  const cap = tall > 2300 ? Math.max(360, tall - 2220) : 0
  const body = tall - cap

  let elevation = brief.worktop + 540
  if (brief.uppers !== 'brak' && brief.height - elevation < 300) elevation = Math.max(brief.worktop + 450, brief.height - 300)
  const high = brief.uppers === 'brak' ? 0 : brief.height - elevation
  if (brief.uppers !== 'brak' && high < 300) notes.push('Przy tej wysokości mebli nie ma miejsca na szafki górne.')
  const upperOn = (leg: Leg) => high >= 300 && leg.key !== 'island' && (leg.key === 'A' || brief.upperSides)
  // Bardzo wysokie górne dzielimy na szafkę i nadstawkę z klapą.
  const second = high > 1000 ? Math.min(450, Math.max(300, high - 720)) : 0
  const main = high - second

  const rows: Plan['rows'] = []
  const uppers = new Map<LegKey, Cell[]>()
  for (const leg of legs) if (leg.key !== 'A' && upperOn(leg)) uppers.set(leg.key, upperCells(leg, brief, elevation, { left: false, right: false }))
  const main_ = has('A')!
  const joined = { left: Boolean(has('left') && uppers.get('left')?.some(({ to }) => to === has('left')!.length - UPPER_BLIND)), right: Boolean(uppers.get('right')?.some(({ from }) => from === UPPER_BLIND)) }
  if (upperOn(main_)) uppers.set('A', upperCells(main_, brief, elevation, joined))

  for (const leg of legs) {
    const gap = leg.key === 'island' ? depth - 1600 - 510 - FRONT : 0
    const { pieces } = leg
    const beside = (index: number, kind: Kind) => pieces[index - 1]?.kind === kind || pieces[index + 1]?.kind === kind
    // Drzwi parami: jedne w lewo, drugie w prawo. Przy rogu zawiasy są od strony rogu.
    let turn = 0
    const hinge = (sections: Section[]): Section[] => {
      const side = (turn += 1) % 2 ? 'left' : 'right'
      return sections.map((section) => (section.kind === 'doors' && section.count === 1 && (section.hinge === 'left' || section.hinge === 'right') ? { ...section, hinge: side } : section))
    }
    const lowUnit = (key: string, piece: Piece, data: Partial<Cabinet> = {}) => {
      const { shape } = template(key)!
      place(leg, key, piece.from, { width: piece.width, height: low, gap, sections: hinge(shelvesIn(shape, low)), ...data })
    }
    pieces.forEach((piece, index) => {
      const { kind, width: w, from } = piece
      if (kind === 'naroznik') place(leg, piece.side === 'left' ? 'dolna-narozna' : 'dolna-narozna-prawa', from, { width: w, height: low })
      else if (kind === 'blenda') place(leg, 'blenda', from, { width: w, height: low, gap: 510 })
      else if (kind === 'zmywarka') lowUnit('front-zmywarka', piece)
      else if (kind === 'zlew') lowUnit(w >= 600 ? 'dolna-zlew' : 'dolna-zlew-1d', piece)
      else if (kind === 'plyta') lowUnit(brief.oven === 'pod-plyta' ? 'dolna-piekarnik' : brief.lower === 'drzwi' ? 'dolna-plyta-drzwi' : 'dolna-plyta-szuflady', piece)
      else if (kind === 'cargo') lowUnit('dolna-cargo', piece)
      else if (kind === 'kosz') lowUnit('dolna-kosz', piece)
      else if (kind === 'otwarta') lowUnit('dolna-otwarta', piece)
      else if (kind === 'mikrofala') lowUnit('dolna-mikrofala', piece)
      else if (kind === 'szuflady') lowUnit(w >= 700 && !beside(index, 'plyta') ? 'dolna-2-szuflady' : 'dolna-szuflady', piece)
      else if (kind === 'drzwi') lowUnit(brief.lower === 'mieszane' ? (w > 600 ? 'dolna-szuflada-2d' : 'dolna-szuflada-drzwi') : w > 600 ? 'dolna-2d' : 'dolna-1d', piece)
      else {
        const above = brief.uppers === 'drzwi' || w < 400 ? 'nadstawka-gleboka' : 'nadstawka-gleboka-klapa'
        if (kind === 'lodowka' && brief.fridge === 'wolnostojaca') {
          const at = from + (leg.key === 'left' ? depth - leg.length : 0)
          openings.push({ id: `lodowka-${openings.length + 1}`, kind: 'obstacle', wall: WALL_OF[leg.key], offset: at, elevation: 0, width: w, height: 1850, depth: 650 })
          const space = Math.min(700, brief.height - 1900)
          if (space >= 300 && brief.uppers !== 'brak') place(leg, above, from, { width: w, height: space, elevation: brief.height - space })
          return
        }
        const key = kind === 'lodowka' ? (body >= 2080 ? 'slupek-lodowka-fronty' : 'slupek-lodowka-dwa-fronty') : kind === 'piekarnik' ? (brief.microwave ? 'slupek-piekarnik-mikrofala' : 'slupek-piekarnik') : w < 450 && body <= 2300 ? 'slupek-cargo' : 'slupek-polki'
        const { shape } = template(key)!
        place(leg, key, from, { width: w, height: body, sections: key === 'slupek-polki' ? hinge(shape.sections) : shape.sections })
        if (cap) place(leg, above, from, { width: w, height: cap, elevation: 100 + body, ...(w < 600 && above === 'nadstawka-gleboka' && { sections: template('nadstawka-1d')!.shape.sections }) })
      }
    })
    if (leg.key === 'left' || leg.key === 'right') place(leg, 'blenda', leg.key === 'left' ? leg.length - CORNER : CORNER - FILLER, { name: 'Blenda w rogu', width: FILLER, height: low, gap: 510, worktop: false })
    if (leg.key === 'island') {
      const panel = { height: brief.worktop - slab, elevation: 0 }
      place(leg, 'bok-ozdobny', 0, { ...panel, depth: 510 + FRONT, gap })
      place(leg, 'bok-ozdobny', leg.length - FRONT, { ...panel, depth: 510 + FRONT, gap })
      const parts = Math.ceil(leg.length / 2600)
      for (let index = 0; index < parts; index += 1) place(leg, 'wyspa-tyl', Math.round((leg.length * index) / parts), { ...panel, width: Math.round((leg.length * (index + 1)) / parts) - Math.round((leg.length * index) / parts), gap: gap - FRONT })
    }

    turn = 0
    const cells = uppers.get(leg.key) ?? []
    for (const cell of cells) {
      const w = cell.to - cell.from
      const front = upperFront ? { front: upperFront } : {}
      const put = (key: string, height: number, at: number, data: Partial<Cabinet> = {}) => place(leg, key, cell.from, { width: w, height, elevation: at, ...front, sections: cell.corner ? shelvesIn(template(key)!.shape, height) : hinge(shelvesIn(template(key)!.shape, height)), ...data })
      if (cell.corner) {
        const key = cell.corner === 'left' ? 'gorna-narozna' : 'gorna-narozna-prawa'
        put(key, main, elevation, { blind: UPPER_BLIND })
        if (second) put(key, second, elevation + main, { blind: UPPER_BLIND, name: 'Nadstawka narożna' })
        continue
      }
      const flap = brief.uppers === 'klapy' && w >= 400
      put(cell.hood ? (w > 600 ? 'gorna-okap-teleskop' : 'gorna-okap-zabudowany') : w < 300 || brief.uppers === 'otwarte' ? 'gorna-otwarta' : flap ? (main <= 480 ? 'gorna-klapa' : main <= 600 ? 'gorna-klapa-polka' : 'gorna-2-klapy') : w > 600 ? 'gorna-2d' : 'gorna-1d', main, elevation)
      if (second) put(w < 300 ? 'gorna-otwarta' : w >= 400 ? 'nadstawka-klapa' : 'nadstawka-1d', second, elevation + main)
    }
    for (const side of ['left', 'right'] as const) {
      const other = has(side)
      if (leg.key === 'A' && other && joined[side] && !cells.some(({ corner }) => corner === side)) notes.push('W rogu nie ma miejsca na górną szafkę narożną.')
      if (leg.key === 'A' && other && joined[side]) place(other, 'blenda-gorna', side === 'left' ? other.length - UPPER_BLIND : UPPER_BLIND - 50, { name: 'Blenda w rogu górna', width: 50, height: high, elevation, gap: 300, ...(upperFront && { front: upperFront }) })
    }
    const up = cells.length > 0 ? ` | górne: ${cells.map((cell) => `${cell.corner ? 'narożna ' : cell.hood ? 'okap ' : ''}${cell.to - cell.from}`).join(', ')}` : ''
    rows.push({ label: LEG_LABEL[leg.key], items: [...pieces.map(({ kind, width: w }) => `${NAME[kind]} ${w}`), ...(up ? [up.slice(3)] : [])] })
  }
  if (brief.window) {
    const { wall, from, width: w, sill, height } = brief.window
    const leg = has(wall === 'A' ? 'A' : wall === 'lewa' ? 'left' : 'right')
    if (leg) openings.push({ id: 'okno-1', kind: 'window', wall: WALL_OF[leg.key], offset: leg.key === 'left' ? depth - from - w : from, elevation: sill, width: w, height, depth: 0 })
    else notes.push('Okno jest na ścianie, na której nie ma mebli, więc nie wpływa na układ.')
  }
  return { design: { ...start, room, openings, cabinets, materials, handles: brief.handles }, notes, rows }
}

// ─── Wybór ──────────────────────────────────────────────────────────────────

const space = (brief: Brief): Check[] => {
  if (brief.layout !== 'U') return []
  const aisle = brief.lengthA - 1200
  return [aisle >= 1000 ? { ok: true, text: `Między ciągami jest ${aisle} mm przejścia.` } : { ok: false, text: `Między ciągami jest tylko ${aisle} mm przejścia. Wygodnie jest od 1000 mm.` }]
}

/** Wyspa stoi 1000 mm od głównego ciągu i co najmniej 900 mm od bocznych. */
const aside = (length: number): number => (length > 1600 ? CORNER + 900 : 0)
const islandSpan = (brief: Brief): [number, number] => {
  const lengths = legLengths(brief)
  return [aside(lengths.left ?? 0), brief.lengthA - aside(lengths.right ?? 0)]
}
function islandStart(brief: Brief): number {
  const [from, to] = islandSpan(brief)
  return Math.round((from + to - (brief.island ?? 0)) / 2)
}
function withIsland(brief: Brief, notes: string[]): Brief {
  if (!brief.island) return brief
  if (brief.layout === 'dwurzedowa') {
    notes.push('W układzie dwurzędowym nie ma miejsca na wyspę, więc ją pominięto.')
    return { ...brief, island: null }
  }
  const [from, to] = islandSpan(brief)
  if (brief.island <= to - from) return brief
  const island = Math.floor((to - from) / 10) * 10
  // Wyspa z płytą lub zlewem potrzebuje jeszcze blatu z obu stron.
  if (island < (brief.islandWith === 'szuflady' ? 800 : 1300)) {
    notes.push('Na wyspę nie ma miejsca: po bokach musi zostać 900 mm przejścia. Pominięto ją.')
    return { ...brief, island: null }
  }
  notes.push(`Wyspa ma ${island} mm zamiast ${brief.island} mm, żeby po bokach zostało 900 mm przejścia.`)
  return { ...brief, island }
}

/** Najlepszy układ i do pięciu innych, w których sprzęty stoją na innych ścianach lub w innej kolejności. */
function distinct<T extends { found: { legs: Leg[] } }>(list: T[]): T[] {
  const seen = new Set<string>()
  return list.filter(({ found }) => {
    const key = found.legs.map((leg) => leg.pieces.filter(({ kind }) => ['zlew', 'plyta', 'lodowka'].includes(kind)).map(({ kind }) => kind).join()).join('/')
    return !seen.has(key) && seen.add(key)
  }).slice(0, 5)
}

export function planKitchen(wish: Brief, catalog: Catalog): Planned {
  const notes: string[] = []
  const brief = withIsland(wish, notes)
  const auto = arrangements(brief)
  const own = brief.rows && Object.values(brief.rows).some((row) => row && row.length > 0) ? brief.rows : null
  type Candidate = { found: NonNullable<ReturnType<typeof legsFor>>; judged: Judged[]; cost: number }
  const rate = (list: Rows[]): Candidate[] => {
    const seen = new Set<string>()
    return list.flatMap((rows) => {
      const found = legsFor(rows, brief)
      const key = JSON.stringify(found?.legs.map(({ pieces }) => pieces))
      if (!found || seen.has(key)) return []
      seen.add(key)
      const judged = judge(found.legs, found.dropped, brief)
      return [{ found, judged, cost: judged.reduce((sum, { cost }) => sum + cost, 0) + 6 * found.notes.length }]
    }).sort((a, b) => a.cost - b.cost)
  }
  // Kolejność podana przez klienta ma pierwszeństwo; brakujące ściany uzupełnia program.
  const wanted = own ? rate(auto.map((rows) => ({ ...rows, ...Object.fromEntries(Object.entries(own).filter(([key, row]) => key in rows && row && row.length > 0)) }))) : []
  if (own && wanted.length === 0) notes.push('Podana kolejność szafek nie mieści się na tej długości, więc program ułożył je sam.')
  const candidates = wanted.length > 0 ? wanted : rate(auto)
  const common = space(brief)
  const plans = distinct(candidates).map(({ found, judged, cost }): Plan => {
    const { design, notes: more, rows } = assemble(found.legs, brief, catalog)
    const problems = buildReport(design, catalog).warnings.filter(({ cabinetId }) => cabinetId !== null)
    const fits: Check = { ok: true, text: 'Szafki wypełniają podaną długość, żadna nie nachodzi na inną i każdą da się wykonać.' }
    const checks: Check[] = [...(problems.length > 0 ? problems.map(({ message }) => ({ ok: false, text: message })) : [fits]), ...common, ...judged.filter(({ text }) => text).map(({ ok, text }) => ({ ok, text }))]
    const where = (kind: Kind) => LEG_LABEL[found.legs.find(({ pieces }) => pieces.some((piece) => piece.kind === kind))?.key ?? 'A'].toLowerCase()
    const main = found.legs[0]!.pieces.filter(({ kind }) => ['zlew', 'plyta', 'lodowka'].includes(kind)).map(({ kind }) => NAME[kind].toLowerCase())
    const title = found.legs.length > 1 ? `Zlew: ${where('zlew')}, płyta: ${where('plyta')}${found.legs.some(({ pieces }) => pieces.some(({ kind }) => kind === 'lodowka')) ? `, lodówka: ${where('lodowka')}` : ''}` : `Od lewej: ${main.join(', ')}`
    return { design: { ...design, kitchen: wish }, title, checks, notes: [...new Set([...found.notes, ...more])], rows, problems: problems.map(({ message }) => message), cost: cost + problems.length * 100 }
  }).sort((a, b) => a.cost - b.cost)
  // Warianty mają się różnić ustawieniem sprzętów, a nie samymi szerokościami.
  const good = plans.filter((plan, index) => plan.cost <= (plans[0]?.cost ?? 0) + 40 && plans.findIndex(({ title }) => title === plan.title) === index).slice(0, 4)
  return { plans: good, tried: auto.length, notes }
}
