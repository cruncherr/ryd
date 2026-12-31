import { appliancesOf } from '@/lib/appliances'
import { buildCabinet, layoutSections } from '@/lib/build'
import { board } from '@/lib/catalog'
import { runs, wallLength, worktops } from '@/lib/room'
import type { Cabinet, Catalog, Design, Wall } from '@/lib/types'

import { CabinetFace } from './CabinetFace'

/** Widok ściany z wymiarami — do edytora, rozpiski i oferty. Rysunek jest wektorowy, więc drukuje się ostro. */
export function Elevation({ design, catalog, wall, selected, onSelect, onOpen, hidden, numbers = true }: { design: Design; catalog: Catalog; wall: Wall; selected?: string[]; onSelect?: (id: string, more: boolean) => void; onOpen?: (id: string) => void; hidden?: (cabinet: Cabinet) => boolean; numbers?: boolean }) {
  const length = wallLength(design.room, wall)
  const { height } = design.room
  const cabinets = design.cabinets.map((cabinet, index) => ({ cabinet, number: index + 1 })).filter(({ cabinet }) => cabinet.wall === wall && !hidden?.(cabinet))
  const type = Math.max(length, height) / 48
  const pad = type * 3.4
  const y = (value: number) => height - value
  /** Pas nad lub pod innymi szafkami nie dostaje wymiaru na wspólnej linii, bo zasłoniłby ich wymiary. */
  const covers = (cabinet: Cabinet, items: typeof cabinets) => cabinet.kind === 'panel' && items.some(({ cabinet: other }) => other.id !== cabinet.id && other.offset < cabinet.offset + cabinet.width - 1 && other.offset + other.width > cabinet.offset + 1 && other.width < cabinet.width)
  const hung = ({ kind, elevation }: Cabinet) => kind === 'wall' || (kind === 'panel' && elevation >= 1200)
  const row = (items: typeof cabinets, line: number) =>
    runs(items.filter(({ cabinet }) => !covers(cabinet, items)).map(({ cabinet }) => cabinet)).flatMap((run) =>
      run.cabinets.map((cabinet) => (
        <g key={cabinet.id}>
          <line stroke="#5c574f" strokeWidth={3} x1={cabinet.offset} x2={cabinet.offset + cabinet.width} y1={line} y2={line} />
          {[cabinet.offset, cabinet.offset + cabinet.width].map((x) => (
            <line key={x} stroke="#5c574f" strokeWidth={3} x1={x} x2={x} y1={line - 25} y2={line + 25} />
          ))}
          <text fill="#1c1a18" fontSize={type} textAnchor="middle" x={cabinet.offset + cabinet.width / 2} y={line - type * 0.25}>
            {cabinet.width}
          </text>
        </g>
      )),
    )
  return (
    <svg aria-label={`Ściana ${wall}, ${length} × ${height} mm`} className="h-auto w-full" role={onSelect ? 'group' : 'img'} viewBox={`${-pad} ${-pad} ${length + 2 * pad} ${height + 2 * pad}`}>
      <rect fill="#ffffff" height={height} stroke="#1c1a18" strokeWidth={5} width={length} x={0} y={0} />
      {design.openings.filter((opening) => opening.wall === wall).map((opening) => (
        <g key={opening.id}>
          <rect fill="#e4ecee" height={opening.height} stroke="#5c574f" strokeDasharray={opening.kind === 'obstacle' ? '20 14' : undefined} strokeWidth={4} width={opening.width} x={opening.offset} y={y(opening.elevation + opening.height)} />
          <text fill="#1c1a18" fontSize={type * 0.85} textAnchor="middle" x={opening.offset + opening.width / 2} y={y(opening.elevation + opening.height / 2)}>
            {opening.width} × {opening.height}
          </text>
        </g>
      ))}
      {worktops(design, catalog).filter((item) => item.wall === wall).map((item) => (
        <rect fill={board(catalog, design.materials.worktop, 'worktop').color} height={item.thickness} key={`${item.from}-${item.gap}`} width={item.length} x={item.from} y={y(item.top + item.thickness)} />
      ))}
      {cabinets.map(({ cabinet, number }) => {
        const front = board(catalog, cabinet.front ?? design.materials.front)
        const thickness = board(catalog, cabinet.carcass ?? design.materials.carcass).thickness
        const active = selected?.includes(cabinet.id)
        const { spans } = layoutSections(cabinet, thickness)
        const bottom = cabinet.elevation
        return (
          <g
            aria-label={onSelect ? `${number}. ${cabinet.name}` : undefined}
            aria-pressed={onSelect ? active : undefined}
            className={onSelect ? 'cursor-pointer' : undefined}
            key={cabinet.id}
            onClick={onSelect && ((event) => onSelect(cabinet.id, event.shiftKey))}
            onDoubleClick={onOpen && (() => onOpen(cabinet.id))}
            onKeyDown={onSelect && ((event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), onSelect(cabinet.id, event.shiftKey)))}
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
          >
            <rect fill={cabinet.kind === 'panel' || cabinet.kind === 'front' ? front.color : '#f6f3ee'} height={cabinet.height} stroke={active ? '#a34e2b' : '#1c1a18'} strokeWidth={active ? 14 : 5} width={cabinet.width} x={cabinet.offset} y={y(bottom + cabinet.height)} />
            {(cabinet.additions.length > 0 || cabinet.edits.length > 0) && (
              <g transform={`translate(${cabinet.offset} ${y(bottom + cabinet.height)})`}>
                <CabinetFace catalog={catalog} height={cabinet.height} panels={buildCabinet(cabinet, design, catalog).panels} />
                {active && <rect fill="none" height={cabinet.height} stroke="#a34e2b" strokeWidth={14} width={cabinet.width} />}
              </g>
            )}
            {cabinet.additions.length === 0 && cabinet.edits.length === 0 && cabinet.kind !== 'panel' && cabinet.kind !== 'front' && spans.map(({ section, from, to, open, front: [low] }) => {
              const blind = Math.min(cabinet.blind, cabinet.width - 100)
              const x0 = cabinet.offset + (cabinet.blindSide === 'left' ? blind : 0)
              const width = cabinet.width - blind
              if (section.kind === 'doors' || section.kind === 'drawers') {
                return Array.from({ length: Math.max(1, section.count) }, (_, index) => {
                  const share = Math.max(1, section.count)
                  const [fx, fy, fw, fh] = section.kind === 'doors' ? [x0 + (index * width) / share, to, width / share, to - low] : [x0, from + ((index + 1) * (to - from)) / share, width, (to - from) / share]
                  return <rect fill={front.color} height={Math.max(1, fh - 6)} key={`${section.id}-${index}`} stroke="#1c1a18" strokeWidth={3} width={Math.max(1, fw - 6)} x={fx + 3} y={y(bottom + fy) + 3} />
                })
              }
              return (
                <g key={section.id}>
                  <rect fill={section.kind === 'niche' ? '#d9d5cc' : '#ffffff'} height={Math.max(1, open[1] - open[0])} stroke="#5c574f" strokeWidth={3} width={Math.max(1, cabinet.width - 2 * thickness)} x={cabinet.offset + thickness} y={y(bottom + open[1])} />
                  {section.kind === 'open' && Array.from({ length: section.shelves }, (_, index) => {
                    const level = open[0] + ((open[1] - open[0]) * (index + 1)) / (section.shelves + 1)
                    return <line key={index} stroke="#5c574f" strokeWidth={12} x1={cabinet.offset + thickness} x2={cabinet.offset + cabinet.width - thickness} y1={y(bottom + level)} y2={y(bottom + level)} />
                  })}
                </g>
              )
            })}
            {appliancesOf(cabinet, 38, thickness).filter(({ kind }) => kind !== 'sink').map(({ position, size }, index) => <rect fill="#3a3d40" height={size[1]} key={`sprzet-${index}`} pointerEvents="none" width={size[0]} x={cabinet.offset + position[0]} y={y(bottom + position[1] + size[1])} />)}
            {numbers && cabinet.width >= type * 1.9 && (
              <g>
                <circle cx={cabinet.offset + cabinet.width / 2} cy={y(bottom + cabinet.height / 2)} fill="#ffffff" r={type * 0.95} stroke="#1c1a18" strokeWidth={3} />
                <text fill="#1c1a18" fontSize={type} textAnchor="middle" x={cabinet.offset + cabinet.width / 2} y={y(bottom + cabinet.height / 2) + type * 0.35}>
                  {number}
                </text>
              </g>
            )}
          </g>
        )
      })}
      {row(cabinets.filter(({ cabinet }) => !hung(cabinet)), height + type * 1.5)}
      {row(cabinets.filter(({ cabinet }) => hung(cabinet)), -type * 0.5)}
      <line stroke="#1c1a18" strokeWidth={3} x1={0} x2={length} y1={height + type * 2.9} y2={height + type * 2.9} />
      <text fill="#1c1a18" fontSize={type} textAnchor="middle" x={length / 2} y={height + type * 2.65}>
        {length}
      </text>
      <text fill="#1c1a18" fontSize={type} textAnchor="middle" transform={`rotate(-90 ${-type} ${height / 2})`} x={-type} y={height / 2}>
        {height}
      </text>
    </svg>
  )
}
