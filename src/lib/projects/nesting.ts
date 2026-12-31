import type { Part } from './cutlist'
import type { Board, Catalog } from './types'

/**
 * Rozkrój na arkusze. Każde cięcie idzie na wylot (tak tnie piła panelowa), więc układ da się wykonać.
 * Sprawdzamy kilka kolejności i sposobów dzielenia reszty, a wybieramy najmniejszą liczbę arkuszy.
 */

export type Placement = { code: string; name: string; x: number; y: number; length: number; width: number; rotated: boolean }
export type Sheet = { placements: Placement[]; used: number }
export type Nesting = { material: Board; sheets: Sheet[]; unplaced: Array<{ code: string; name: string; length: number; width: number }>; yield: number }

type Item = { code: string; name: string; length: number; width: number; rotate: boolean }
type Rect = { x: number; y: number; w: number; h: number }

const ORDERS: Array<(a: Item, b: Item) => number> = [
  (a, b) => b.length * b.width - a.length * a.width,
  (a, b) => b.length - a.length || b.width - a.width,
  (a, b) => b.width - a.width || b.length - a.length,
  (a, b) => Math.max(b.length, b.width) - Math.max(a.length, a.width),
]
type Split = 'short' | 'long' | 'horizontal' | 'vertical'
const SPLITS: Split[] = ['short', 'long', 'horizontal', 'vertical']

function pack(items: Item[], width: number, height: number, kerf: number, split: Split): Array<{ placements: Placement[]; free: Rect[] }> {
  const sheets: Array<{ placements: Placement[]; free: Rect[] }> = []
  for (const item of items) {
    let best: { sheet: number; rect: number; rotated: boolean; score: number } | null = null
    const look = (sheet: number) => {
      sheets[sheet]!.free.forEach((rect, index) => {
        for (const rotated of item.rotate ? [false, true] : [false]) {
          const w = rotated ? item.width : item.length
          const h = rotated ? item.length : item.width
          if (w > rect.w + 1e-6 || h > rect.h + 1e-6) continue
          const score = Math.min(rect.w - w, rect.h - h)
          if (!best || score < best.score) best = { sheet, rect: index, rotated, score }
        }
      })
    }
    // Najpierw arkusze już zaczęte, od pierwszego.
    for (let sheet = 0; sheet < sheets.length && !best; sheet += 1) look(sheet)
    if (!best) {
      sheets.push({ placements: [], free: [{ x: 0, y: 0, w: width, h: height }] })
      look(sheets.length - 1)
    }
    const chosen = best as { sheet: number; rect: number; rotated: boolean } | null
    if (!chosen) continue
    const sheet = sheets[chosen.sheet]!
    const [rect] = sheet.free.splice(chosen.rect, 1) as [Rect]
    const w = chosen.rotated ? item.width : item.length
    const h = chosen.rotated ? item.length : item.width
    sheet.placements.push({ code: item.code, name: item.name, x: rect.x, y: rect.y, length: w, width: h, rotated: chosen.rotated })
    const restW = rect.w - w - kerf
    const restH = rect.h - h - kerf
    const horizontal = split === 'horizontal' || (split === 'short' && restW < restH) || (split === 'long' && restW >= restH)
    const right: Rect = { x: rect.x + w + kerf, y: rect.y, w: restW, h: horizontal ? h : rect.h }
    const above: Rect = { x: rect.x, y: rect.y + h + kerf, w: horizontal ? rect.w : w, h: restH }
    for (const free of [right, above]) if (free.w > 0 && free.h > 0) sheet.free.push(free)
  }
  return sheets
}

export function nest(parts: Part[], material: Board, catalog: Catalog): Nesting {
  const { kerf, trim } = catalog.rules
  const width = material.sheetLength - 2 * trim
  const height = material.sheetWidth - 2 * trim
  const items: Item[] = []
  const unplaced: Nesting['unplaced'] = []
  for (const part of parts) {
    const rotate = !material.grain
    const fits = (part.cutLength <= width && part.cutWidth <= height) || (rotate && part.cutWidth <= width && part.cutLength <= height)
    for (let index = 0; index < part.quantity; index += 1) {
      if (fits) items.push({ code: part.code, name: part.name, length: part.cutLength, width: part.cutWidth, rotate })
      else unplaced.push({ code: part.code, name: part.name, length: part.cutLength, width: part.cutWidth })
    }
  }
  let best: ReturnType<typeof pack> | null = null
  let bestRest = -1
  for (const order of ORDERS) {
    const sorted = [...items].sort(order)
    for (const split of SPLITS) {
      const sheets = pack(sorted, width, height, kerf, split)
      // Przy tej samej liczbie arkuszy lepszy jest układ z większym użytecznym odpadem.
      const rest = Math.max(0, ...(sheets[sheets.length - 1]?.free.map((rect) => rect.w * rect.h) ?? []))
      if (!best || sheets.length < best.length || (sheets.length === best.length && rest > bestRest)) {
        best = sheets
        bestRest = rest
      }
    }
  }
  const area = material.sheetLength * material.sheetWidth
  const sheets = (best ?? []).map(({ placements }) => ({
    placements: placements.map((placement) => ({ ...placement, x: placement.x + trim, y: placement.y + trim })),
    used: placements.reduce((total, placement) => total + placement.length * placement.width, 0) / area,
  }))
  return { material, sheets, unplaced, yield: sheets.length ? sheets.reduce((total, sheet) => total + sheet.used, 0) / sheets.length : 0 }
}
