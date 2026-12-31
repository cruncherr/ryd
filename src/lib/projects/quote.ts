import { fromGrosze, toGrosze } from '@/lib/money'

import { board } from './catalog'
import { byMaterial, hardwareRows, type Report } from './cutlist'
import { nest, type Nesting } from './nesting'
import type { Board, Catalog, Design, Pricing } from './types'

/** Wycena: koszty netto, marża, rabat i VAT. Kwoty liczone na groszach. */

export type CostLine = { group: 'Materiały' | 'Okucia' | 'Praca'; name: string; quantity: number; unit: string; price: number | null; total: number }
export type Quote = {
  lines: CostLine[]
  cost: number
  margin: number
  extras: number
  discount: number
  net: number
  vatRate: number
  vat: number
  gross: number
  /** Pozycje bez ceny: dopóki są, suma jest niepełna. */
  missing: string[]
  /** Koszt w podziale na grupy. */
  groups: Record<CostLine['group'], number>
}

/** Obrzeża kupuje się z zapasem na końcówki. */
export const EDGE_ALLOWANCE = 1.1

export const nestAll = (report: Report, catalog: Catalog): Nesting[] => byMaterial(report.parts, catalog).filter(({ material }) => !material.ordered).map(({ material, parts }) => nest(parts, material, catalog))

/** Ile sztuk blatu trzeba kupić. Odcinki układamy od najdłuższego; dłuższy niż blat łączy się z kilku. */
export function worktopPieces(lengths: number[], stock: number, kerf: number): number {
  const free: number[] = []
  let whole = 0
  for (const length of [...lengths].sort((a, b) => b - a)) {
    whole += Math.floor(length / stock)
    const rest = length % stock
    if (rest === 0) continue
    const found = free.findIndex((space) => space >= rest)
    if (found >= 0) free[found] = free[found]! - rest - kerf
    else free.push(stock - rest - kerf)
  }
  return whole + free.length
}

export const worktopCount = (report: Report, material: Board, catalog: Catalog): number =>
  worktopPieces(Array.from({ length: report.copies }, () => report.worktops.map(({ length }) => length)).flat(), material.sheetLength, catalog.rules.kerf)

export function buildQuote(report: Report, nestings: Nesting[], design: Design, catalog: Catalog, pricing: Pricing): Quote {
  const lines: CostLine[] = []
  const add = (group: CostLine['group'], name: string, quantity: number, unit: string, price: number | null) => {
    if (quantity <= 0) return
    const amount = Math.round(quantity * 100) / 100
    lines.push({ group, name, quantity: amount, unit, price, total: fromGrosze(toGrosze(price ?? 0) * amount) })
  }

  for (const { material, sheets, unplaced } of nestings) add('Materiały', material.name, sheets.length + unplaced.length, 'ark.', material.price)
  for (const { material, area } of byMaterial(report.parts, catalog)) if (material.ordered) add('Materiały', material.name, area, 'm²', material.price)
  const top = board(catalog, design.materials.worktop, 'worktop')
  add('Materiały', top.name, worktopCount(report, top, catalog), 'szt.', top.price)
  let meters = 0
  for (const [id, length] of Object.entries(report.edges)) {
    const edge = catalog.edges.find((item) => item.id === id)
    meters += length
    add('Materiały', edge?.name ?? 'Obrzeże', Math.ceil(length * EDGE_ALLOWANCE), 'mb', edge?.price ?? null)
  }

  for (const row of hardwareRows(report.hardware)) add('Okucia', row.label, row.quantity, row.unit, catalog.hardware[row.key] ?? null)

  const { rates } = catalog
  const count = report.boxes * report.copies
  add('Praca', 'Rozkrój', nestings.reduce((total, item) => total + item.sheets.length, 0), 'ark.', rates.cutPerSheet)
  add('Praca', 'Oklejanie', Math.ceil(meters), 'mb', rates.edgingPerMeter)
  add('Praca', 'Wykonanie szafek', count, 'szt.', rates.perCabinet)
  add('Praca', 'Wykonanie szuflad', report.drawers, 'szt.', rates.perDrawer)
  add('Praca', 'Montaż u klienta', count, 'szt.', rates.assemblyPerCabinet)
  add('Praca', 'Transport', report.cabinets.length > 0 ? 1 : 0, 'usł.', rates.transport)

  const groups = { Materiały: 0, Okucia: 0, Praca: 0 }
  for (const line of lines) groups[line.group] = fromGrosze(toGrosze(groups[line.group]) + toGrosze(line.total))
  const cost = lines.reduce((total, line) => total + toGrosze(line.total), 0)
  const marginRate = pricing.margin ?? catalog.margin
  const margin = Math.round((cost * (marginRate ?? 0)) / 100)
  const extras = pricing.extras.reduce((total, extra) => total + toGrosze(extra.amount), 0)
  const discount = Math.round(((cost + margin + extras) * pricing.discount) / 100)
  const net = cost + margin + extras - discount
  const vatRate = pricing.vat ?? catalog.vat
  const vat = Math.round((net * vatRate) / 100)
  const missing = lines.filter(({ price }) => price === null).map(({ name }) => name)
  if (marginRate === null && lines.length > 0) missing.push('Marża')
  return { lines, cost: fromGrosze(cost), margin: fromGrosze(margin), extras: fromGrosze(extras), discount: fromGrosze(discount), net: fromGrosze(net), vatRate, vat: fromGrosze(vat), gross: fromGrosze(net + vat), missing, groups }
}
