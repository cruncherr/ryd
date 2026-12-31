import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Plane, Vector3 } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

import { appliancesOf } from '@/lib/appliances'
import { buildCabinet } from '@/lib/build'
import { board } from '@/lib/catalog'
import { originOf, plinths, WALL_ANGLE, wallLength, worktops } from '@/lib/room'
import type { Cabinet, Catalog, Design, Wall } from '@/lib/types'

import { ACCENT, Block, EDGES, Lights, MM, PanelModel } from './Model'
import type { Look } from './look'

/** Widok 3D. Rysuje dokładnie te panele, które trafiają do rozpiski. Jednostka sceny to metr. */

/** Kierunek „w prawo” wzdłuż ściany. */
const ALONG: Record<Wall, [number, number, number]> = { A: [1, 0, 0], B: [0, 0, 1], C: [-1, 0, 0], D: [0, 0, -1] }
const INTO: Record<Wall, [number, number, number]> = { A: [0, 0, 1], B: [-1, 0, 0], C: [0, 0, -1], D: [1, 0, 0] }

/** Ściana, za którą stoi kamera, zasłaniałaby pokój: jej szafki są wtedy prawie przezroczyste. */
const GHOST = 0.1
/** Wyspa stoi daleko od ściany, więc nie znika razem z nią. */
const AWAY = 700
const behind = (room: Design['room'], x: number, z: number): Wall[] => [...(z < 0 ? ['A' as const] : []), ...(x > room.width ? ['B' as const] : []), ...(z > room.depth ? ['C' as const] : []), ...(x < 0 ? ['D' as const] : [])]
type CabinetProps = {
  cabinet: Cabinet
  design: Design
  catalog: Catalog
  selected: boolean
  fronts: boolean
  look: Look
  outline: boolean
  ghost: boolean
  controlsRef: RefObject<OrbitControls | null>
  onSelect: (id: string, more: boolean) => void
  onOpen: (id: string) => void
  onMenu: (id: string, x: number, y: number) => void
  /** `free` = bez przyciągania, gdy trzymany jest Ctrl. */
  onMove: (id: string, offset: number, done: boolean, free: boolean) => void
}

function CabinetModel({ cabinet, design, catalog, selected, fronts, look, outline, ghost, controlsRef, onSelect, onOpen, onMenu, onMove }: CabinetProps) {
  const { materials, handles, joint, room } = design
  const { panels, fittings } = useMemo(() => buildCabinet(cabinet, { materials, handles, joint }, catalog), [cabinet, materials, handles, joint, catalog])
  const opacity = ghost && !selected ? GHOST : 1
  const drag = useRef<{ plane: Plane; start: Vector3; offset: number; x: number; y: number; moved: boolean; last: number } | null>(null)

  const down = (event: ThreeEvent<PointerEvent>) => {
    if (event.button !== 0) return
    event.stopPropagation()
    onSelect(cabinet.id, event.shiftKey)
    const plane = new Plane().setFromNormalAndCoplanarPoint(new Vector3(...INTO[cabinet.wall]), event.point)
    drag.current = { plane, start: event.point.clone(), offset: cabinet.offset, x: event.clientX, y: event.clientY, moved: false, last: cabinet.offset }
    if (controlsRef.current) controlsRef.current.enabled = false
    ;(event.target as Element).setPointerCapture(event.pointerId)
  }
  const move = (event: ThreeEvent<PointerEvent>) => {
    const state = drag.current
    if (!state) return
    event.stopPropagation()
    if (!state.moved && Math.hypot(event.clientX - state.x, event.clientY - state.y) < 6) return
    const point = event.ray.intersectPlane(state.plane, new Vector3())
    if (!point) return
    state.moved = true
    const shift = point.sub(state.start).dot(new Vector3(...ALONG[cabinet.wall])) / MM
    state.last = state.offset + shift
    onMove(cabinet.id, state.last, false, event.ctrlKey || event.metaKey)
  }
  const up = (event: ThreeEvent<PointerEvent>) => {
    const state = drag.current
    if (!state) return
    drag.current = null
    if (controlsRef.current) controlsRef.current.enabled = true
    ;(event.target as Element).releasePointerCapture(event.pointerId)
    if (state.moved) onMove(cabinet.id, state.last, true, event.ctrlKey || event.metaKey)
  }

  return (
    <group onContextMenu={(event) => { event.stopPropagation(); onMenu(cabinet.id, event.clientX, event.clientY) }} onDoubleClick={(event) => { event.stopPropagation(); onOpen(cabinet.id) }} onPointerCancel={up} onPointerDown={down} onPointerMove={move} onPointerUp={up} position={originOf(room, cabinet)} rotation={[0, WALL_ANGLE[cabinet.wall], 0]}>
      {panels.map((panel) => {
        const front = panel.role === 'front' || panel.role === 'blind'
        if (front && !fronts) return null
        return <PanelModel catalog={catalog} key={panel.id} look={look} opacity={opacity} outline={outline} panel={panel} pickable={opacity === 1} />
      })}
      {look !== 'edges' && fittings.map((item, index) => <Block color="#9a9a98" key={index} opacity={opacity} pickable={false} position={item.position} size={item.size} />)}
      {look === 'solid' && appliancesOf(cabinet, board(catalog, materials.worktop, 'worktop').thickness, board(catalog, cabinet.carcass ?? materials.carcass).thickness).map((item, index) => <Block color={item.color} key={`sprzet-${index}`} opacity={opacity} pickable={false} position={item.position} size={item.size} />)}
      {selected && <lineSegments geometry={EDGES} position={[cabinet.width / 2, cabinet.height / 2, cabinet.depth / 2 + 10]} scale={[cabinet.width + 8, cabinet.height + 8, cabinet.depth + 48]}><lineBasicMaterial color={ACCENT} /></lineSegments>}
    </group>
  )
}

function Room({ design, catalog, hidden }: { design: Design; catalog: Catalog; hidden: Wall[] }) {
  const { room } = design
  const top = board(catalog, design.materials.worktop, 'worktop')
  const front = board(catalog, design.materials.front)
  const seen = (wall: Wall, gap = 0) => (hidden.includes(wall) && gap < AWAY ? GHOST : 1)
  return (
    <>
      <mesh position={[room.width / 2, -1, room.depth / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[room.width, room.depth]} />
        <meshStandardMaterial color="#cfc4b2" roughness={0.9} />
      </mesh>
      {(['A', 'B', 'C', 'D'] as const).map((wall) => {
        const length = wallLength(room, wall)
        return (
          <group key={wall} position={originOf(room, { wall, offset: 0, elevation: 0 })} rotation={[0, WALL_ANGLE[wall], 0]}>
            {/* Ścianę widać tylko od środka, więc nie zasłania pokoju. */}
            <mesh position={[length / 2, room.height / 2, -1]}>
              <planeGeometry args={[length, room.height]} />
              <meshStandardMaterial color="#efebe3" roughness={1} />
            </mesh>
            {design.openings.filter((opening) => opening.wall === wall).map((opening) => (
              <Block color={opening.kind === 'window' ? '#b9d3dc' : opening.kind === 'door' ? '#a58a6b' : '#b0aca4'} key={opening.id} opacity={seen(wall)} position={[opening.offset, opening.elevation, 0]} size={[opening.width, opening.height, Math.max(8, opening.depth)]} />
            ))}
          </group>
        )
      })}
      {worktops(design, catalog).map((item, index) => (
        <group key={`blat-${index}`} position={originOf(room, { wall: item.wall, offset: item.from, gap: item.gap, elevation: item.top })} rotation={[0, WALL_ANGLE[item.wall], 0]}>
          <Block color={top.color} opacity={seen(item.wall, item.gap)} position={[0, 0, 0]} size={[item.length, item.thickness, item.depth]} />
        </group>
      ))}
      {plinths(design).filter((item) => item.depth > 50).map((item, index) => (
        <group key={`cokol-${index}`} position={originOf(room, { wall: item.wall, offset: item.from, gap: item.gap, elevation: 0 })} rotation={[0, WALL_ANGLE[item.wall], 0]}>
          <Block color={front.color} opacity={seen(item.wall, item.gap)} position={[0, 0, item.depth - front.thickness]} size={[item.length, item.height, front.thickness]} />
        </group>
      ))}
    </>
  )
}

function Camera({ controlsRef, design, reset, onWalls }: { controlsRef: RefObject<OrbitControls | null>; design: Design; reset: number; onWalls: (walls: string) => void }) {
  const { camera, gl, invalidate } = useThree()
  const { width, depth, height } = design.room
  useEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement)
    orbit.maxPolarAngle = Math.PI / 2 - 0.02
    orbit.minDistance = 0.4
    orbit.maxDistance = 40
    orbit.addEventListener('change', () => invalidate())
    controlsRef.current = orbit
    return () => {
      controlsRef.current = null
      orbit.dispose()
    }
  }, [camera, gl, invalidate, controlsRef])
  useEffect(() => {
    const orbit = controlsRef.current
    if (!orbit) return
    const look = () => onWalls(behind({ width, depth, height }, camera.position.x / MM, camera.position.z / MM).join(''))
    orbit.addEventListener('change', look)
    look()
    return () => orbit.removeEventListener('change', look)
  }, [camera, controlsRef, width, depth, height, onWalls])
  useEffect(() => {
    const orbit = controlsRef.current
    if (!orbit) return
    const size = Math.max(width, depth, height) * MM
    camera.position.set(width * MM * 0.62, height * MM * 0.85, depth * MM + size * 0.75)
    orbit.target.set((width * MM) / 2, height * MM * 0.4, depth * MM * 0.25)
    orbit.update()
    invalidate()
  }, [camera, controlsRef, width, depth, height, reset, invalidate])
  return null
}

type SceneProps = Pick<CabinetProps, 'design' | 'catalog' | 'fronts' | 'look' | 'outline' | 'onMove' | 'onOpen' | 'onMenu'> & { selected: string[]; hidden: (cabinet: Cabinet) => boolean; onSelect: (id: string | null, more: boolean) => void; reset: number }

export default function Scene({ design, catalog, fronts, look, outline, selected, hidden, onSelect, onOpen, onMenu, onMove, reset }: SceneProps) {
  const controlsRef = useRef<OrbitControls | null>(null)
  const [walls, setWalls] = useState('')
  return (
    <Canvas camera={{ fov: 42, near: 0.05, far: 120 }} dpr={[1, 2]} fallback={<p className="p-6">Ta przeglądarka nie pokazuje 3D. Skorzystaj z widoku ścian.</p>} flat frameloop="demand" onPointerMissed={(event) => event.type === 'click' && !event.shiftKey && onSelect(null, false)}>
      <Lights />
      <Camera controlsRef={controlsRef} design={design} onWalls={setWalls} reset={reset} />
      <group scale={MM}>
        <Room catalog={catalog} design={design} hidden={[...walls] as Wall[]} />
        {design.cabinets.filter((cabinet) => !hidden(cabinet)).map((cabinet) => (
          <CabinetModel cabinet={cabinet} catalog={catalog} controlsRef={controlsRef} design={design} fronts={fronts} ghost={cabinet.gap < AWAY && walls.includes(cabinet.wall)} key={cabinet.id} look={look} onMenu={onMenu} onMove={onMove} onOpen={onOpen} onSelect={onSelect} outline={outline} selected={selected.includes(cabinet.id)} />
        ))}
      </group>
    </Canvas>
  )
}
