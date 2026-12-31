import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BoxGeometry, CanvasTexture, CylinderGeometry, EdgesGeometry, Mesh, Quaternion, Vector3 } from 'three'

import { edgeAt, SIDE_VECTORS, type Panel, type Vec } from '@/lib/build'
import { board } from '@/lib/catalog'
import { SIDES, type Catalog } from '@/lib/types'

import { EDGE_COLORS, type Look } from './look'

/** Wspólne klocki widoków 3D: ten sam panel w projekcie i w edytorze szafki. Jednostka sceny to metr. */

export const MM = 0.001
export const BOX = new BoxGeometry(1, 1, 1)
export const EDGES = new EdgesGeometry(BOX)
const TUBE = new CylinderGeometry(0.5, 0.5, 1, 14)
export const INK = '#1c1a18'
export const ACCENT = '#a34e2b'
export const skip = () => null


export function Block({ position, size, color, edge = INK, opacity = 1, outline = true, pickable = opacity === 1 }: { position: Vec; size: Vec; color: string; edge?: string; opacity?: number; outline?: boolean; pickable?: boolean }) {
  return (
    <group position={[position[0] + size[0] / 2, position[1] + size[1] / 2, position[2] + size[2] / 2]} scale={[size[0], size[1], size[2]]}>
      <mesh geometry={BOX} raycast={pickable ? Mesh.prototype.raycast : skip}>
        <meshStandardMaterial color={color} depthWrite={opacity === 1} key={opacity === 1 ? 'pełny' : 'duch'} opacity={opacity} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} roughness={0.75} transparent={opacity < 1} />
      </mesh>
      {outline && (
        <lineSegments geometry={EDGES} raycast={skip}>
          <lineBasicMaterial color={edge} opacity={opacity < 0.2 && edge === INK ? 0.18 : 0.6} transparent />
        </lineSegments>
      )}
    </group>
  )
}

/** Uchwyt biegnie między otworami, które naprawdę zostaną wywiercone. */
function Handle({ panel, opacity }: { panel: Panel; opacity: number }) {
  const holes = panel.drills.filter((drill) => drill.through && drill.diameter === 5)
  const [a, b] = holes
  if (!a) return null
  const end = b ?? a
  const min: Vec = [Math.min(a.at[0], end.at[0]) - 6, Math.min(a.at[1], end.at[1]) - 6, panel.position[2] + panel.size[2]]
  return <Block color="#2b2b2b" opacity={opacity} pickable={false} position={min} size={[Math.abs(a.at[0] - end.at[0]) + 12, Math.abs(a.at[1] - end.at[1]) + 12, 24]} />
}

function Bands({ panel, catalog }: { panel: Panel; catalog: Catalog }) {
  return SIDES.map((side) => {
    const at = edgeAt(panel, side)
    const id = at && panel.edging[at]
    if (!id) return null
    const axis = SIDE_VECTORS[side].findIndex((value) => value !== 0)
    const forward = SIDE_VECTORS[side][axis]! > 0
    const position = panel.position.map((value, index) => (index === axis ? value + (forward ? panel.size[axis]! - 1 : -3) : value - 0.5)) as unknown as Vec
    const size = panel.size.map((value, index) => (index === axis ? 4 : value + 1)) as unknown as Vec
    const thick = (catalog.edges.find((edge) => edge.id === id)?.thickness ?? 1) > 1
    return <Block color={thick ? EDGE_COLORS.thick : EDGE_COLORS.thin} key={side} outline={false} pickable={false} position={position} size={size} />
  })
}

const UP = new Vector3(0, 1, 0)
function Holes({ panel }: { panel: Panel }) {
  return panel.drills.map((drill, index) => {
    const direction = new Vector3(...drill.dir)
    const middle = new Vector3(...drill.at).addScaledVector(direction, drill.depth / 2)
    return (
      <mesh geometry={TUBE} key={index} position={middle} quaternion={new Quaternion().setFromUnitVectors(UP, direction)} raycast={skip} renderOrder={2} scale={[drill.diameter, drill.depth, drill.diameter]}>
        <meshBasicMaterial color={drill.diameter >= 30 ? '#2f5f9e' : drill.through ? ACCENT : INK} depthTest={false} opacity={0.85} transparent />
      </mesh>
    )
  })
}

type PanelProps = { panel: Panel; catalog: Catalog; look: Look; outline?: boolean; opacity?: number; selected?: boolean; fault?: boolean; pickable?: boolean }

export function PanelModel({ panel, catalog, look, outline = true, opacity = 1, selected = false, fault = false, pickable }: PanelProps) {
  const strength = look === 'xray' || look === 'drills' ? Math.min(opacity, 0.16) : opacity
  const color = fault ? '#d9534a' : look === 'edges' ? '#dedad2' : board(catalog, panel.materialId).color
  const { position: p, size: s } = panel
  return (
    <>
      <Block color={color} edge={selected ? ACCENT : INK} opacity={selected ? Math.max(strength, 0.55) : strength} outline={outline || selected} pickable={pickable ?? strength === 1} position={p} size={s} />
      {selected && (
        <lineSegments geometry={EDGES} position={[p[0] + s[0] / 2, p[1] + s[1] / 2, p[2] + s[2] / 2]} raycast={skip} renderOrder={3} scale={[s[0] + 3, s[1] + 3, s[2] + 3]}>
          <lineBasicMaterial color={ACCENT} depthTest={false} transparent />
        </lineSegments>
      )}
      {look === 'edges' && <Bands catalog={catalog} panel={panel} />}
      {look === 'drills' && <Holes panel={panel} />}
      {panel.role === 'front' && look !== 'drills' && look !== 'xray' && <Handle opacity={opacity} panel={panel} />}
    </>
  )
}

/** Napis zawsze zwrócony do patrzącego. `height` w milimetrach. */
export function Label({ text, at, height }: { text: string; at: Vec; height: number }) {
  const { invalidate } = useThree()
  const { texture, ratio } = useMemo(() => {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')!
    const font = '600 44px Inter, Arial, sans-serif'
    context.font = font
    canvas.width = Math.ceil(context.measureText(text).width) + 36
    canvas.height = 64
    context.font = font
    context.fillStyle = 'rgb(255 255 255 / 0.94)'
    context.beginPath()
    context.roundRect(0, 0, canvas.width, canvas.height, 16)
    context.fill()
    context.fillStyle = INK
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(text, canvas.width / 2, 34)
    return { texture: new CanvasTexture(canvas), ratio: canvas.width / canvas.height }
  }, [text])
  useEffect(() => {
    invalidate()
    return () => texture.dispose()
  }, [texture, invalidate])
  return (
    <sprite position={[at[0], at[1], at[2]]} raycast={skip} renderOrder={5} scale={[height * ratio, height, 1]}>
      <spriteMaterial depthTest={false} map={texture} toneMapped={false} transparent />
    </sprite>
  )
}

export function Lights() {
  return (
    <>
      <color args={['#ebe6de']} attach="background" />
      <ambientLight intensity={2.1} />
      <directionalLight intensity={1.3} position={[3, 6, 5]} />
      <directionalLight intensity={0.35} position={[-4, 3, -2]} />
    </>
  )
}
