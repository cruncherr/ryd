'use client'

import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { BoxGeometry, EdgesGeometry, Mesh, Plane, Vector3 } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

import { buildCabinet, type Panel, type Vec } from '@/lib/projects/build'
import { board } from '@/lib/projects/catalog'
import { originOf, plinths, WALL_ANGLE, wallLength, worktops } from '@/lib/projects/room'
import type { Cabinet, Catalog, Design, Wall } from '@/lib/projects/types'

/** Widok 3D. Rysuje dokładnie te panele, które trafiają do rozpiski. Jednostka sceny to metr. */

const BOX = new BoxGeometry(1, 1, 1)
const EDGES = new EdgesGeometry(BOX)
const MM = 0.001
/** Kierunek „w prawo” wzdłuż ściany. */
const ALONG: Record<Wall, [number, number, number]> = { A: [1, 0, 0], B: [0, 0, 1], C: [-1, 0, 0], D: [0, 0, -1] }
const INTO: Record<Wall, [number, number, number]> = { A: [0, 0, 1], B: [-1, 0, 0], C: [0, 0, -1], D: [1, 0, 0] }

/** Ściana, za którą stoi kamera, zasłaniałaby pokój: jej szafki są wtedy prawie przezroczyste. */
const GHOST = 0.1
const behind = (room: Design['room'], x: number, z: number): Wall[] => [...(z < 0 ? ['A' as const] : []), ...(x > room.width ? ['B' as const] : []), ...(z > room.depth ? ['C' as const] : []), ...(x < 0 ? ['D' as const] : [])]
const skip = () => null

function Block({ position, size, color, edge = '#1c1a18', opacity = 1 }: { position: Vec; size: Vec; color: string; edge?: string; opacity?: number }) {
  return (
    <group position={[position[0] + size[0] / 2, position[1] + size[1] / 2, position[2] + size[2] / 2]} scale={[size[0], size[1], size[2]]}>
      <mesh geometry={BOX} {...(opacity < 1 ? { raycast: skip } : { raycast: Mesh.prototype.raycast })}>
        <meshStandardMaterial color={color} depthWrite={opacity === 1} key={opacity === 1 ? 'pełny' : 'duch'} opacity={opacity} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} roughness={0.75} transparent={opacity < 1} />
      </mesh>
      <lineSegments geometry={EDGES} raycast={skip}>
        <lineBasicMaterial color={edge} opacity={opacity < 1 ? 0.18 : 0.55} transparent />
      </lineSegments>
    </group>
  )
}

/** Uchwyt biegnie między otworami, które naprawdę zostaną wywiercone. */
function Handle({ panel, opacity }: { panel: Panel; opacity: number }) {
  const holes = panel.drills.filter((drill) => drill.through && drill.diameter === 5)
  const [a, b] = holes
  if (!a) return null
  const end = b ?? a
  const z = panel.position[2] + panel.size[2]
  const min: Vec = [Math.min(a.at[0], end.at[0]) - 6, Math.min(a.at[1], end.at[1]) - 6, z]
  return <Block color="#2b2b2b" opacity={opacity} position={min} size={[Math.abs(a.at[0] - end.at[0]) + 12, Math.abs(a.at[1] - end.at[1]) + 12, 24]} />
}

type CabinetProps = {
  cabinet: Cabinet
  design: Design
  catalog: Catalog
  selected: boolean
  fronts: boolean
  ghost: boolean
  controlsRef: RefObject<OrbitControls | null>
  onSelect: (id: string) => void
  onMove: (id: string, offset: number, done: boolean) => void
}

function CabinetModel({ cabinet, design, catalog, selected, fronts, ghost, controlsRef, onSelect, onMove }: CabinetProps) {
  const { materials, handles, joint, room } = design
  const { panels } = useMemo(() => buildCabinet(cabinet, { materials, handles, joint }, catalog), [cabinet, materials, handles, joint, catalog])
  const opacity = ghost && !selected ? GHOST : 1
  const drag = useRef<{ plane: Plane; start: Vector3; offset: number; x: number; y: number; moved: boolean; last: number } | null>(null)

  const down = (event: ThreeEvent<PointerEvent>) => {
    if (event.button !== 0) return
    event.stopPropagation()
    onSelect(cabinet.id)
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
    onMove(cabinet.id, state.last, false)
  }
  const up = (event: ThreeEvent<PointerEvent>) => {
    const state = drag.current
    if (!state) return
    drag.current = null
    if (controlsRef.current) controlsRef.current.enabled = true
    ;(event.target as Element).releasePointerCapture(event.pointerId)
    if (state.moved) onMove(cabinet.id, state.last, true)
  }

  return (
    <group onPointerCancel={up} onPointerDown={down} onPointerMove={move} onPointerUp={up} position={originOf(room, cabinet)} rotation={[0, WALL_ANGLE[cabinet.wall], 0]}>
      {panels.map((panel) => {
        const front = panel.role === 'front' || panel.role === 'blind'
        if (front && !fronts) return null
        return (
          <group key={panel.id}>
            <Block color={board(catalog, panel.materialId).color} edge={selected ? '#a34e2b' : '#1c1a18'} opacity={opacity} position={panel.position} size={panel.size} />
            {panel.role === 'front' && <Handle opacity={opacity} panel={panel} />}
          </group>
        )
      })}
      {selected && <lineSegments geometry={EDGES} position={[cabinet.width / 2, cabinet.height / 2, cabinet.depth / 2 + 10]} scale={[cabinet.width + 8, cabinet.height + 8, cabinet.depth + 48]}><lineBasicMaterial color="#a34e2b" /></lineSegments>}
    </group>
  )
}

function Room({ design, catalog, hidden }: { design: Design; catalog: Catalog; hidden: Wall[] }) {
  const { room } = design
  const top = board(catalog, design.materials.worktop, 'worktop')
  const front = board(catalog, design.materials.front)
  const seen = (wall: Wall) => (hidden.includes(wall) ? GHOST : 1)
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
          <Block color={top.color} opacity={seen(item.wall)} position={[0, 0, 0]} size={[item.length, item.thickness, item.depth]} />
        </group>
      ))}
      {plinths(design).filter((item) => item.depth > 50).map((item, index) => (
        <group key={`cokol-${index}`} position={originOf(room, { wall: item.wall, offset: item.from, gap: item.gap, elevation: 0 })} rotation={[0, WALL_ANGLE[item.wall], 0]}>
          <Block color={front.color} opacity={seen(item.wall)} position={[0, 0, item.depth - front.thickness]} size={[item.length, item.height, front.thickness]} />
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

type SceneProps = Pick<CabinetProps, 'design' | 'catalog' | 'fronts' | 'onMove'> & { selected: string | null; onSelect: (id: string | null) => void; reset: number }

export default function Scene({ design, catalog, fronts, selected, onSelect, onMove, reset }: SceneProps) {
  const controlsRef = useRef<OrbitControls | null>(null)
  const [walls, setWalls] = useState('')
  return (
    <Canvas camera={{ fov: 42, near: 0.05, far: 120 }} dpr={[1, 2]} fallback={<p className="p-6">Ta przeglądarka nie pokazuje 3D. Skorzystaj z widoku ścian.</p>} flat frameloop="demand" onPointerMissed={() => onSelect(null)}>
      <color args={['#ebe6de']} attach="background" />
      <ambientLight intensity={2.1} />
      <directionalLight intensity={1.3} position={[3, 6, 5]} />
      <directionalLight intensity={0.35} position={[-4, 3, -2]} />
      <Camera controlsRef={controlsRef} design={design} onWalls={setWalls} reset={reset} />
      <group scale={MM}>
        <Room catalog={catalog} design={design} hidden={[...walls] as Wall[]} />
        {design.cabinets.map((cabinet) => (
          <CabinetModel cabinet={cabinet} catalog={catalog} controlsRef={controlsRef} design={design} fronts={fronts} ghost={walls.includes(cabinet.wall)} key={cabinet.id} onMove={onMove} onSelect={onSelect} selected={selected === cabinet.id} />
        ))}
      </group>
    </Canvas>
  )
}
