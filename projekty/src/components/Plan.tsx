import { useRef, type PointerEvent } from 'react'

import { appliancesOf } from '@/lib/appliances'
import { board } from '@/lib/catalog'
import { boxOf, wallLength, worktops } from '@/lib/room'
import { WALLS, type Cabinet, type Catalog, type Design, type Wall } from '@/lib/types'

/** Kierunek „w prawo” wzdłuż ściany na rzucie (x w prawo, y w dół). */
const ALONG: Record<Wall, [number, number]> = { A: [1, 0], B: [0, 1], C: [-1, 0], D: [0, -1] }

type Props = {
  design: Design
  catalog: Catalog
  selected: string[]
  hidden: (cabinet: Cabinet) => boolean
  onSelect: (id: string | null, more: boolean) => void
  onOpen: (id: string) => void
  onMove: (id: string, offset: number, done: boolean, free: boolean) => void
}

/** Rzut pomieszczenia z góry. Szafki można przesuwać wzdłuż ściany. */
export function Plan({ design, catalog, selected, hidden, onSelect, onOpen, onMove }: Props) {
  const { room } = design
  const drag = useRef<{ id: string; wall: Wall; offset: number; x: number; y: number; moved: boolean; last: number } | null>(null)
  const type = Math.max(room.width, room.depth) / 42
  const pad = type * 3
  const point = (event: PointerEvent<SVGElement>) => {
    const svg = event.currentTarget.ownerSVGElement ?? (event.currentTarget as unknown as SVGSVGElement)
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM()!.inverse())
  }
  const move = (event: PointerEvent<SVGElement>) => {
    const state = drag.current
    if (!state) return
    const at = point(event)
    const [dx, dy] = [at.x - state.x, at.y - state.y]
    if (!state.moved && Math.hypot(dx, dy) < 25) return
    state.moved = true
    state.last = state.offset + dx * ALONG[state.wall][0] + dy * ALONG[state.wall][1]
    onMove(state.id, state.last, false, event.ctrlKey || event.metaKey)
  }
  const up = (event: PointerEvent<SVGElement>) => {
    const state = drag.current
    drag.current = null
    if (state?.moved) onMove(state.id, state.last, true, event.ctrlKey || event.metaKey)
  }
  const items = design.cabinets.map((cabinet, index) => ({ cabinet, number: index + 1 })).filter(({ cabinet }) => !hidden(cabinet)).sort((a, b) => a.cabinet.elevation - b.cabinet.elevation)
  // Z dwóch wiszących jedna nad drugą numer ma tylko górna.
  const covered = (cabinet: Cabinet) => cabinet.kind === 'wall' && items.some(({ cabinet: other }) => other.kind === 'wall' && other.wall === cabinet.wall && other.offset === cabinet.offset && other.width === cabinet.width && other.elevation > cabinet.elevation)
  const names: Record<Wall, [number, number]> = { A: [room.width / 2, -type], B: [room.width + type * 1.4, room.depth / 2], C: [room.width / 2, room.depth + type * 1.8], D: [-type * 1.4, room.depth / 2] }
  return (
    <svg aria-label="Rzut z góry" className="h-full max-h-full w-full" onClick={(event) => event.target === event.currentTarget && onSelect(null, false)} role="group" viewBox={`${-pad} ${-pad} ${room.width + 2 * pad} ${room.depth + 2 * pad}`}>
      <rect fill="#ffffff" height={room.depth} onClick={() => onSelect(null, false)} stroke="#1c1a18" strokeWidth={14} width={room.width} />
      {worktops(design, catalog).map((item, index) => {
        const box = boxOf(room, { ...item, offset: item.from, width: item.length, height: item.thickness, elevation: item.top })
        return <rect fill={board(catalog, design.materials.worktop, 'worktop').color} height={box.max[2] - box.min[2]} key={`blat-${index}`} opacity={0.35} pointerEvents="none" width={box.max[0] - box.min[0]} x={box.min[0]} y={box.min[2]} />
      })}
      {design.openings.map((item) => {
        const box = boxOf(room, { ...item, depth: Math.max(item.depth, 60) })
        return <rect fill={item.kind === 'window' ? '#b9d3dc' : item.kind === 'door' ? '#a58a6b' : '#b0aca4'} height={box.max[2] - box.min[2]} key={item.id} width={box.max[0] - box.min[0]} x={box.min[0]} y={box.min[2]} />
      })}
      {items.map(({ cabinet, number }) => {
        const box = boxOf(room, cabinet)
        const [w, h] = [box.max[0] - box.min[0], box.max[2] - box.min[2]]
        const active = selected.includes(cabinet.id)
        // Numer wiszącej stoi przy ścianie, a stojącej przy froncie, żeby się nie zakrywały.
        const [ax, ay] = ALONG[cabinet.wall]
        const shift = cabinet.kind === 'panel' ? 0 : (Math.abs(ax) * h + Math.abs(ay) * w) / 2 - type * 0.75
        const toward = cabinet.kind === 'wall' ? -shift : shift
        return (
          <g
            aria-label={`${number}. ${cabinet.name}`}
            aria-pressed={active}
            className="cursor-pointer"
            key={cabinet.id}
            onDoubleClick={() => onOpen(cabinet.id)}
            onKeyDown={(event) => event.key === 'Enter' && onSelect(cabinet.id, event.shiftKey)}
            onPointerCancel={up}
            onPointerDown={(event) => {
              if (event.button !== 0) return
              onSelect(cabinet.id, event.shiftKey)
              const at = point(event)
              drag.current = { id: cabinet.id, wall: cabinet.wall, offset: cabinet.offset, x: at.x, y: at.y, moved: false, last: cabinet.offset }
              event.currentTarget.setPointerCapture(event.pointerId)
            }}
            onPointerMove={move}
            onPointerUp={up}
            role="button"
            tabIndex={0}
          >
            <rect fill={cabinet.kind === 'wall' ? '#ffffff' : '#f1ece3'} fillOpacity={cabinet.kind === 'wall' ? 0.7 : 1} height={h} stroke={active ? '#a34e2b' : '#1c1a18'} strokeDasharray={cabinet.kind === 'wall' ? '40 24' : undefined} strokeWidth={active ? 20 : 7} width={w} x={box.min[0]} y={box.min[2]} />
            {appliancesOf(cabinet, 0, 18).filter(({ kind }) => kind !== 'oven').map(({ kind, position, size }) => {
              const place = boxOf(room, { ...cabinet, offset: cabinet.offset + position[0], gap: cabinet.gap + position[2], width: size[0], depth: size[2] })
              return <rect fill={kind === 'hob' ? '#6b7075' : '#c9ced0'} height={place.max[2] - place.min[2]} key={kind} opacity={0.6} rx={20} width={place.max[0] - place.min[0]} x={place.min[0]} y={place.min[2]} />
            })}
            {Math.min(w, h) > type && !covered(cabinet) && (
              <text dominantBaseline="central" fill="#1c1a18" fontSize={type * 0.9} textAnchor="middle" x={(box.min[0] + box.max[0]) / 2 - ay * toward} y={(box.min[2] + box.max[2]) / 2 + ax * toward}>
                {number}
              </text>
            )}
          </g>
        )
      })}
      {WALLS.map((wall) => (
        <text fill="#5c574f" fontSize={type} key={wall} textAnchor="middle" transform={wall === 'B' || wall === 'D' ? `rotate(${wall === 'B' ? 90 : -90} ${names[wall].join(' ')})` : undefined} x={names[wall][0]} y={names[wall][1]}>
          {wall} · {wallLength(room, wall)}
        </text>
      ))}
    </svg>
  )
}
