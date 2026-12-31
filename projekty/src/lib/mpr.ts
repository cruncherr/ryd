import { strToU8, zipSync } from 'fflate'

import { acrossOf, dot, flipped, twoSided, type Panel, type Vec } from './build'
import { byMaterial, type Part, type Report } from './cutlist'
import type { Catalog } from './types'

/**
 * Pliki dla maszyn: programy woodWOP (.mpr, zapis 4.0) z obrysem i wierceniami oraz lista formatek dla piły.
 *
 * Układ na maszynie: X po długości, Y po szerokości, początek w lewym dolnym rogu, wiercona strona do góry.
 * Program używa trzech operacji: WerkStck (formatka), BohrVert (z góry) i BohrHoriz (w czoło, środek grubości).
 */

export type MachineDrill =
  | { kind: 'vertical'; x: number; y: number; diameter: number; depth: number; through: boolean }
  | { kind: 'horizontal'; x: number; y: number; diameter: number; depth: number; direction: 'XP' | 'XM' | 'YP' | 'YM' }

const fixed = (value: number): number => Math.round(value * 100) / 100

export function machineDrills(panel: Panel): MachineDrill[] {
  const { along, face, position, size } = panel
  const across = acrossOf(panel)
  /** Odległość od początku formatki: oś może biec przeciwnie do osi szafki. */
  const measure = (axis: Vec, point: Vec): number => {
    const relative: Vec = [point[0] - position[0], point[1] - position[1], point[2] - position[2]]
    const value = dot(relative, axis)
    return fixed(axis.some((part) => part < 0) ? value - dot(size, axis) : value)
  }
  return panel.drills.flatMap((drill): MachineDrill[] => {
    const x = measure(along, drill.at)
    const y = measure(across, drill.at)
    const down = dot(drill.dir, face)
    if (down !== 0) {
      // Otwory od spodu ma osobny program na drugą stronę.
      if (down > 0 && !drill.through) return []
      return [{ kind: 'vertical', x, y, diameter: drill.diameter, depth: drill.depth, through: drill.through }]
    }
    const forward = dot(drill.dir, along)
    const direction = forward > 0 ? 'XP' : forward < 0 ? 'XM' : dot(drill.dir, across) > 0 ? 'YP' : 'YM'
    return [{ kind: 'horizontal', x, y, diameter: drill.diameter, depth: drill.depth, direction }]
  })
}

/** Programy maszynowe czytają tylko podstawowe znaki. */
export const plain = (value: string): string =>
  value.replace(/ł/g, 'l').replace(/Ł/g, 'L').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '').replace(/["\\<>]/g, '')
const fileName = (value: string): string => plain(value).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

const numberText = (value: number): string => String(fixed(value))
const block = (head: string, values: Record<string, string>): string => [`<${head}\\`, ...Object.entries(values).map(([key, value]) => `${key}="${value}"`), ''].join('\r\n')

/** `back` = program na drugą stronę: tylko otwory od spodu, formatka obrócona wzdłuż długiej krawędzi. */
export function mprProgram(part: Part, project: string, back = false): string {
  if (!part.panel) throw new Error('Brak opisu formatki')
  const { length, width, thickness } = part
  const drills = back ? machineDrills(flipped(part.panel)).filter((drill) => drill.kind === 'vertical' && !drill.through) : machineDrills(part.panel)
  const six = (value: number) => value.toFixed(6)
  const head = ['[H', 'VERSION="4.0"', 'OP="0"', 'MAT="HOMAG"', 'INCH="0"', `_BSX=${six(length)}`, `_BSY=${six(width)}`, `_BSZ=${six(thickness)}`, '_FNX=0.000000', '_FNY=0.000000', '_RNX=0.000000', '_RNY=0.000000', '_RNZ=0.000000', `_RX=${six(length)}`, `_RY=${six(width)}`, '']
  const variables = ['[001', `L="${numberText(length)}"`, 'KM="Dlugosc"', `B="${numberText(width)}"`, 'KM="Szerokosc"', `D="${numberText(thickness)}"`, 'KM="Grubosc"', '']
  const operations = drills.map((drill) =>
    drill.kind === 'vertical'
      ? block('102 \\BohrVert', { XA: numberText(drill.x), YA: numberText(drill.y), BM: drill.through ? 'LSL' : 'LS', TI: drill.through ? 'D' : numberText(drill.depth), DU: numberText(drill.diameter), AN: '1', AB: '32', WI: '0' })
      : block('103 \\BohrHoriz', { XA: drill.direction === 'XP' ? '0' : drill.direction === 'XM' ? 'L' : numberText(drill.x), YA: drill.direction === 'YP' ? '0' : drill.direction === 'YM' ? 'B' : numberText(drill.y), ZA: 'D/2', DU: numberText(drill.diameter), TI: numberText(drill.depth), BM: drill.direction, AN: '1', AB: '32' }),
  )
  return [
    head.join('\r\n'),
    variables.join('\r\n'),
    block('100 \\WerkStck', { LA: 'L', BR: 'B', DI: 'D', FNX: '0', FNY: '0', AX: '0', AY: '0' }),
    block('101 \\Kommentar', { KM: plain(`${project} / ${part.code} ${part.name} / ${part.cabinet}${back ? ' / DRUGA STRONA' : ''}`) }),
    ...operations,
    '!\r\n',
  ].join('\r\n')
}

const cell = (value: string | number): string => (typeof value === 'number' ? String(value).replace('.', ',') : `"${value.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`)

export function cutlistCsv(report: Report, catalog: Catalog): string {
  const edge = (id: string | null) => catalog.edges.find((item) => item.id === id)?.name ?? ''
  const head = ['Nr', 'Element', 'Szafka', 'Materiał', 'Grubość', 'Długość cięcia', 'Szerokość cięcia', 'Ilość', 'Obrót dozwolony', 'Długość gotowa', 'Szerokość gotowa', 'Obrzeże dł. 1', 'Obrzeże dł. 2', 'Obrzeże szer. 1', 'Obrzeże szer. 2', 'Program']
  const rows = byMaterial(report.parts.filter((part) => !part.ordered), catalog).flatMap(({ material, parts }) =>
    parts.map((part) => [part.code, part.name, part.cabinet, material.name, part.thickness, part.cutLength, part.cutWidth, part.quantity, part.grain ? 'nie' : 'tak', part.length, part.width, edge(part.edging.y0), edge(part.edging.y1), edge(part.edging.x0), edge(part.edging.x1), hasProgram(part) ? programName(part) : '']),
  )
  return `\uFEFF${[head, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')}\r\n`
}

export const hasProgram = (part: Part): boolean => !part.ordered && Boolean(part.panel?.drills.length)
export const programName = (part: Part, back = false): string => `${part.code.replace('.', '_')}_${fileName(part.name)}${back ? '_druga_strona' : ''}.mpr`

const README = `PLIKI DLA MASZYN — PRZECZYTAJ PRZED UŻYCIEM

1. Te programy powstały automatycznie i NIE były uruchamiane na Twojej maszynie.
   Otwórz każdy w woodWOP, sprawdź obrys, otwory i symulację. Pierwszą sztukę wykonaj na odpadzie.
2. X = długość, Y = szerokość, początek w lewym dolnym rogu. Wiercona strona leży do góry.
3. Wymiary w programach to wymiary GOTOWE, po oklejeniu. Wymiary do cięcia są w pliku formatki.csv.
4. Średnice: 35 zawias, 5 prowadnik zawiasu, podpórka i uchwyt, 7 konfirmat w boku, 5 konfirmat w czole, 8 kołek.
   Maszyna musi mieć te wiertła. Numerów narzędzi program nie narzuca.
5. Programy nie zawierają: otworów pod prowadnice szuflad, wkrętów zawiasów, połączeń skrzyń szuflad ani rowków.
   Zależą od producenta okuć.
6. Plik z dopiskiem „druga_strona” to otwory od spodu tej samej formatki. Obróć ją wokół długiej krawędzi:
   długość zostaje w X, a szerokość liczy się od przeciwnej krawędzi.
`

export function machineZip(report: Report, catalog: Catalog, project: string): Uint8Array {
  const files: Record<string, Uint8Array> = { 'PRZECZYTAJ.txt': strToU8(`\uFEFF${README.replace(/\n/g, '\r\n')}`), 'formatki.csv': strToU8(cutlistCsv(report, catalog)) }
  for (const part of report.parts) {
    if (!hasProgram(part)) continue
    files[`woodwop/${programName(part)}`] = strToU8(mprProgram(part, project))
    if (twoSided(part.panel!)) files[`woodwop/${programName(part, true)}`] = strToU8(mprProgram(part, project, true))
  }
  return zipSync(files)
}
