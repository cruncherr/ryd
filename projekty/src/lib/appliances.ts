import { layoutSections } from './build'
import type { Cabinet } from './types'

/** Sprzęt pokazywany tylko na podglądzie, rozpoznany po nazwie szafki. Nie trafia do rozpiski ani wyceny. */
export type Appliance = { kind: 'sink' | 'hob' | 'oven'; color: string; position: [number, number, number]; size: [number, number, number] }

export function appliancesOf(cabinet: Cabinet, slab: number, board: number): Appliance[] {
  const { name, width, height, depth, kind, sections } = cabinet
  const text = name.toLowerCase()
  const list: Appliance[] = []
  const onTop = (type: 'sink' | 'hob', color: string, wide: number, deep: number) => {
    const w = Math.min(wide, width - 60)
    list.push({ kind: type, color, position: [(width - w) / 2, height + slab, 60], size: [w, type === 'sink' ? 4 : 8, deep] })
  }
  if (kind === 'base' && cabinet.worktop) {
    if (/zlewozmyw/.test(text)) onTop('sink', '#7f8587', 760, 440)
    else if (/pod płytę|pod piekarnik/.test(text)) onTop('hob', '#1f2123', width > 700 ? 760 : 570, 480)
  }
  if (cabinet.edits.length === 0) {
    for (const { section, open } of layoutSections({ height, sections }, board).spans) {
      if (section.kind !== 'niche' || !(/piekarnik|kompakt/.test(text) || (/mikrofal/.test(text) && section.height === 380))) continue
      list.push({ kind: 'oven', color: '#26282a', position: [board + 2, open[0] + 2, 20], size: [width - 2 * board - 4, open[1] - open[0] - 4, depth - 2] })
    }
  }
  return list
}
