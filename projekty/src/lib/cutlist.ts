import { buildCabinet, type Built, type Hardware, type Panel } from './build'
import { board } from './catalog'
import { checkRoom, plinths, worktops, type Plinth, type Warning, type Worktop } from './room'
import { hardwareModel } from './producers'
import { HARDWARE, type Board, type Cabinet, type Catalog, type Design, type HardwareKey } from './types'

/** Rozpiska: wszystkie formatki projektu z wymiarem gotowym i wymiarem do cięcia. */

export type Part = {
  /** Numer na liście i na etykiecie, np. „3.05”. */
  code: string
  name: string
  cabinet: string
  materialId: string
  /** Wymiar gotowy, po oklejeniu. */
  length: number
  width: number
  thickness: number
  /** Wymiar do cięcia: pomniejszony o grubość obrzeża. */
  cutLength: number
  cutWidth: number
  grain: boolean
  /** Kupowana gotowa na wymiar — nie trafia na piłę ani na wiertarkę. */
  ordered: boolean
  quantity: number
  edging: { x0: string | null; x1: string | null; y0: string | null; y1: string | null }
  panel: Panel | null
}

export type CabinetReport = { number: number; cabinet: Cabinet; built: Built }

export type Report = {
  /** Liczba jednakowych kompletów. Formatki, okucia i obrzeża są już przez nią pomnożone; szafki i blaty dotyczą jednego. */
  copies: number
  cabinets: CabinetReport[]
  /** Szafki z korpusem w jednym komplecie; same fronty, blendy i półki się nie liczą. */
  boxes: number
  parts: Part[]
  hardware: Hardware
  drawers: number
  /** Metry obrzeża na wymiar, bez naddatku. */
  edges: Record<string, number>
  worktops: Worktop[]
  plinths: Plinth[]
  warnings: Warning[]
}

export const isBox = ({ kind }: Pick<Cabinet, 'kind'>): boolean => kind !== 'panel' && kind !== 'front'

const round = (value: number): number => Math.round(value * 10) / 10

const signature = (part: Part): string =>
  JSON.stringify([
    part.name, part.materialId, part.length, part.width, part.thickness, part.edging,
    // Kształt wierceń względem samej formatki, bez położenia w szafce.
    part.panel?.along, part.panel?.face, part.panel?.drills.map(({ at, ...drill }) => [at.map((value, axis) => round(value - part.panel!.position[axis]!)), drill]),
  ])

export function buildReport(design: Design, catalog: Catalog): Report {
  const { copies } = design
  const cabinets = design.cabinets.map((cabinet, index) => ({ number: index + 1, cabinet, built: buildCabinet(cabinet, design, catalog) }))
  const edgeThickness = (id: string | null) => (id ? (catalog.edges.find((edge) => edge.id === id)?.thickness ?? 0) : 0)
  const hardware: Hardware = {}
  const edges: Record<string, number> = {}
  const parts: Part[] = []
  const warnings: Warning[] = [...checkRoom(design)]

  for (const { number, cabinet, built } of cabinets) {
    built.issues.forEach((message) => warnings.push({ cabinetId: cabinet.id, message: `„${cabinet.name}”: ${message}` }))
    for (const [key, count] of Object.entries(built.hardware) as Array<[HardwareKey, number]>) hardware[key] = round((hardware[key] ?? 0) + count * copies)
    const own = new Map<string, Part>()
    for (const panel of built.panels) {
      const { x0, x1, y0, y1 } = panel.edging
      const part: Part = {
        code: '',
        name: panel.name,
        cabinet: `${number}. ${cabinet.name}`,
        materialId: panel.materialId,
        length: panel.length,
        width: panel.width,
        thickness: panel.thickness,
        cutLength: round(panel.length - edgeThickness(x0) - edgeThickness(x1)),
        cutWidth: round(panel.width - edgeThickness(y0) - edgeThickness(y1)),
        grain: board(catalog, panel.materialId).grain,
        ordered: board(catalog, panel.materialId).ordered,
        quantity: copies,
        edging: panel.edging,
        panel,
      }
      const key = signature(part)
      const same = own.get(key)
      if (same) same.quantity += copies
      else own.set(key, part)
    }
    ;[...own.values()].forEach((part, index) => parts.push({ ...part, code: `${number}.${String(index + 1).padStart(2, '0')}` }))
  }

  const strips = plinths(design)
  const front = board(catalog, design.materials.front)
  strips.forEach((strip, index) => {
    // Długi cokół dzielimy na równe części, które mieszczą się na arkuszu.
    const pieces = Math.max(1, Math.ceil(strip.length / (front.sheetLength - 2 * catalog.rules.trim)))
    const length = round(strip.length / pieces)
    const edge = front.ordered ? null : design.materials.edge
    parts.push({
      code: `C.${String(index + 1).padStart(2, '0')}`, name: 'Cokół', cabinet: `Ściana ${strip.wall}`, materialId: front.id, length, width: strip.height, thickness: front.thickness,
      cutLength: length, cutWidth: round(strip.height - edgeThickness(edge)), grain: front.grain, ordered: front.ordered, quantity: pieces * copies, edging: { x0: null, x1: null, y0: null, y1: edge }, panel: null,
    })
  })

  for (const part of parts) {
    const { x0, x1, y0, y1 } = part.edging
    for (const [id, length] of [[x0, part.width], [x1, part.width], [y0, part.length], [y1, part.length]] as const) {
      if (id) edges[id] = (edges[id] ?? 0) + (length * part.quantity) / 1000
    }
  }
  if (catalog.drawer.kind === 'box' && !catalog.drawer.confirmed && hardware.slide) {
    warnings.push({ cabinetId: null, message: `Szuflady „${catalog.drawer.name}”: porównaj wymiary den i tyłów z kartą producenta i potwierdź je w cenniku.` })
  }
  for (const id of new Set(parts.map(({ materialId }) => materialId))) {
    const material = board(catalog, id)
    if (material.check) warnings.push({ cabinetId: null, message: `„${material.name}”: format ${material.sheetLength} × ${material.sheetWidth} i grubość są typowe. Potwierdź je u dostawcy i zaznacz to w cenniku.` })
  }
  return { copies, cabinets, boxes: cabinets.filter(({ cabinet }) => isBox(cabinet)).length, parts, hardware, drawers: copies * cabinets.reduce((total, { built }) => total + built.drawers, 0), edges, worktops: worktops(design, catalog), plinths: strips, warnings }
}

export type HardwareRow = { label: string; unit: string; quantity: number; price: number | null }

/** Okucia policzone z szafek i osprzęt dodany ręcznie. */
export const hardwareRows = ({ hardware, copies }: Pick<Report, 'hardware' | 'copies'>, design: Pick<Design, 'accessories'>, catalog: Catalog): HardwareRow[] => [
  ...HARDWARE.flatMap(({ value, label, unit }) => {
    const model = hardwareModel(catalog, value)
    return hardware[value] ? [{ label: model ? `${label}: ${model}` : label, unit, quantity: hardware[value], price: catalog.hardware[value] ?? null }] : []
  }),
  ...design.accessories.flatMap(({ id, quantity }) => {
    const item = catalog.accessories.find((accessory) => accessory.id === id)
    return item ? [{ label: item.name, unit: 'szt.', quantity: quantity * copies, price: item.price }] : []
  }),
]

export const partArea = (part: Pick<Part, 'length' | 'width' | 'quantity'>): number => (part.length * part.width * part.quantity) / 1_000_000

export function byMaterial(parts: Part[], catalog: Catalog): Array<{ material: Board; parts: Part[]; count: number; area: number }> {
  const groups = new Map<string, Part[]>()
  for (const part of parts) groups.set(part.materialId, [...(groups.get(part.materialId) ?? []), part])
  return [...groups].map(([id, items]) => ({
    material: board(catalog, id),
    parts: items,
    count: items.reduce((total, part) => total + part.quantity, 0),
    area: items.reduce((total, part) => total + partArea(part), 0),
  }))
}

/** „Z 720, S 510” → krótki zapis oklein: ile krawędzi po długości i szerokości. */
export const edgingText = ({ edging }: Pick<Part, 'edging'>): string => {
  const long = Number(Boolean(edging.y0)) + Number(Boolean(edging.y1))
  const short = Number(Boolean(edging.x0)) + Number(Boolean(edging.x1))
  return [long ? `${long}× długość` : '', short ? `${short}× szerokość` : ''].filter(Boolean).join(', ') || '—'
}
