import { useMemo } from 'react'

import { buildCabinet, type Panel } from '@/lib/build'
import { board, emptyDesign } from '@/lib/catalog'
import type { CabinetShape, Catalog, Design } from '@/lib/types'

/** Szafka od frontu narysowana z prawdziwych formatek. Zero jest w lewym dolnym rogu korpusu. */
export function CabinetFace({ panels, catalog, height, fronts = true }: { panels: Panel[]; catalog: Catalog; height: number; fronts?: boolean }) {
  const shown = panels.filter((panel) => !['back', 'drawer', 'drawerBottom'].includes(panel.role) && (fronts || (panel.role !== 'front' && panel.role !== 'blind')))
  const reach = (panel: Panel) => panel.position[2] + panel.size[2]
  return [...shown].sort((a, b) => reach(a) - reach(b)).map(({ key, role, materialId, position, size }) => (
    <rect fill={role === 'front' || role === 'blind' || role === 'panel' ? board(catalog, materialId).color : '#ffffff'} height={Math.max(1, size[1])} key={key} stroke="#1c1a18" strokeWidth={3} width={Math.max(1, size[0])} x={position[0]} y={height - position[1] - size[1]} />
  ))
}

/** Miniatura w bibliotece. */
export function Thumb({ shape, catalog, materials }: { shape: CabinetShape; catalog: Catalog; materials?: Design['materials'] }) {
  const panels = useMemo(() => buildCabinet({ ...shape, id: 'miniatura' }, { ...emptyDesign(catalog), ...(materials ? { materials } : {}) }, catalog).panels, [shape, catalog, materials])
  const pad = Math.max(shape.width, shape.height) * 0.04
  return (
    <svg aria-hidden="true" className="h-14 w-14 shrink-0" preserveAspectRatio="xMidYMid meet" viewBox={`${-pad} ${-pad} ${shape.width + 2 * pad} ${shape.height + 2 * pad}`}>
      <rect fill="#e3ddd2" height={shape.height} width={shape.width} />
      <CabinetFace catalog={catalog} height={shape.height} panels={panels} />
    </svg>
  )
}
