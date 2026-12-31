import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import { DoubleSide, type PerspectiveCamera } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

import type { Built } from '@/lib/build'
import type { Space } from '@/lib/elements'
import type { CabinetShape, Catalog } from '@/lib/types'

import { ACCENT, Block, EDGES, Label, Lights, MM, PanelModel, skip } from './Model'
import type { Look } from './look'

export type Side3d = 'P' | 'N' | 'B' | 'T'

/** Rzuty prostokątne udaje kamera z bardzo wąskim kątem stojąca daleko, więc przybliżanie i obrót działają tak samo. */
function Rig({ shape, view, reset }: { shape: Pick<CabinetShape, 'width' | 'height' | 'depth'>; view: Side3d; reset: number }) {
  const { camera, gl, size, invalidate } = useThree()
  const { width, height, depth } = shape
  const ratio = size.width / size.height
  useEffect(() => {
    const lens = camera as PerspectiveCamera
    const [w, h, d] = [width * MM, height * MM, depth * MM]
    lens.fov = view === 'P' ? 32 : 2.5
    const [across, up, deep] = view === 'B' ? [d, h, w] : view === 'T' ? [w, d, h] : view === 'N' ? [w, h, d] : [w + d * 0.5, h + d * 0.35, d]
    const half = Math.tan((lens.fov * Math.PI) / 360)
    const distance = (Math.max(up, across / ratio) * 0.62) / half + deep / 2
    const direction = { P: [0.45, 0.3, 1], N: [0, 0, 1], B: [1, 0, 0], T: [0, 1, 0.0001] }[view] as [number, number, number]
    const scale = distance / Math.hypot(...direction)
    lens.near = distance / 60
    lens.far = distance * 6
    lens.position.set(w / 2 + direction[0] * scale, h / 2 + direction[1] * scale, d / 2 + direction[2] * scale)
    lens.updateProjectionMatrix()
    const orbit = new OrbitControls(lens, gl.domElement)
    orbit.target.set(w / 2, h / 2, d / 2)
    orbit.minDistance = distance / 8
    orbit.maxDistance = distance * 3
    orbit.enableRotate = view === 'P'
    orbit.addEventListener('change', () => invalidate())
    orbit.update()
    invalidate()
    return () => orbit.dispose()
  }, [camera, gl, invalidate, width, height, depth, view, reset, ratio])
  return null
}

/** Miejsce, w którym stanie element: położenie i napis ze światłem. */
export type Aim = { axis: 0 | 1; at: number; thickness: number; label: string }

function Hotspot({ space, front, text, onPick, aim }: { space: Space; front: number; text: number } & Pick<Props, 'onPick' | 'aim'>) {
  const [over, setOver] = useState<[number, number] | null>(null)
  const [w, h] = [space.x[1] - space.x[0], space.y[1] - space.y[0]]
  const { invalidate } = useThree()
  const point = (event: ThreeEvent<MouseEvent>): [number, number] => {
    event.stopPropagation()
    const local = event.object.worldToLocal(event.point.clone())
    return [space.x[0] + w * (local.x + 0.5), space.y[0] + h * (local.y + 0.5)]
  }
  const target = over && aim(space, ...over)
  return (
    <>
    <mesh
      onClick={(event) => onPick(space, ...point(event))}
      onPointerMove={(event) => {
        setOver(point(event))
        invalidate()
      }}
      onPointerOut={() => {
        setOver(null)
        invalidate()
      }}
      position={[space.x[0] + w / 2, space.y[0] + h / 2, front]}
      renderOrder={4}
      scale={[w, h, 1]}
    >
      <planeGeometry />
      <meshBasicMaterial color={ACCENT} depthTest={false} opacity={over ? 0.42 : 0.2} side={DoubleSide} transparent />
    </mesh>
    {target && (
      <>
        <mesh position={target.axis === 0 ? [target.at + target.thickness / 2, space.y[0] + h / 2, front] : [space.x[0] + w / 2, target.at + target.thickness / 2, front]} raycast={skip} renderOrder={5} scale={target.axis === 0 ? [target.thickness, h, 1] : [w, target.thickness, 1]}>
          <planeGeometry />
          <meshBasicMaterial color={ACCENT} depthTest={false} side={DoubleSide} transparent />
        </mesh>
        <Label at={target.axis === 0 ? [target.at + target.thickness / 2, space.y[0] + h * 0.8, front] : [space.x[0] + w * 0.75, target.at + target.thickness / 2, front]} height={text} text={target.label} />
      </>
    )}
    </>
  )
}

type Props = {
  shape: CabinetShape
  built: Built
  catalog: Catalog
  view: Side3d
  look: Look
  outline: boolean
  fronts: boolean
  sizes: boolean
  reset: number
  selected: string[]
  spaces: Space[]
  /** Wybrane narzędzie czeka na wskazanie przestrzeni. */
  picking: boolean
  onSelect: (key: string | null) => void
  onPick: (space: Space, x: number, y: number) => void
  aim: (space: Space, x: number, y: number) => Aim | null
}

/** Jedna szafka w edytorze. Zero w lewym dolnym tylnym rogu. */
export default function ElementScene({ shape, built, catalog, view, look, outline, fronts, sizes, reset, selected, spaces, picking, onSelect, onPick, aim }: Props) {
  const pressed = useRef<{ x: number; y: number } | null>(null)
  const { width, height, depth } = shape
  const text = Math.max(width, height) / 17
  const visible = built.panels.filter((panel) => fronts || (panel.role !== 'front' && panel.role !== 'blind'))
  return (
    <Canvas camera={{ fov: 32 }} dpr={[1, 2]} fallback={<p className="p-6">Ta przeglądarka nie pokazuje 3D. Elementy wybieraj z listy.</p>} flat frameloop="demand" onPointerMissed={(event) => event.type === 'click' && onSelect(null)}>
      <Lights />
      <Rig reset={reset} shape={shape} view={view} />
      <group scale={MM}>
        {visible.map((panel) => {
          const front = panel.role === 'front' || panel.role === 'blind'
          return (
            <group
              key={panel.key}
              onClick={(event) => {
                // Obrót kamery, który zaczął się na płycie, nie jest jej wyborem.
                const start = pressed.current
                if (picking || (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6)) return
                event.stopPropagation()
                onSelect(panel.key)
              }}
              onPointerDown={(event) => (pressed.current = { x: event.clientX, y: event.clientY })}
            >
              <PanelModel catalog={catalog} fault={Boolean(panel.addition && built.faults[panel.addition])} look={look} opacity={picking && front ? 0.15 : 1} outline={outline} panel={panel} pickable={!picking} selected={selected.includes(panel.key)} />
            </group>
          )
        })}
        {built.hidden.map((panel) => (
          <lineSegments geometry={EDGES} key={panel.key} position={[panel.position[0] + panel.size[0] / 2, panel.position[1] + panel.size[1] / 2, panel.position[2] + panel.size[2] / 2]} raycast={skip} scale={[panel.size[0], panel.size[1], panel.size[2]]}>
            <lineDashedMaterial color={selected.includes(panel.key) ? ACCENT : '#8d877c'} />
          </lineSegments>
        ))}
        {look !== 'edges' && built.fittings.map((item, index) => <Block color="#9a9a98" key={index} pickable={false} position={item.position} size={item.size} />)}
        {picking && spaces.map((space) => <Hotspot aim={aim} front={depth + 30} key={space.key} onPick={onPick} space={space} text={text} />)}
        {sizes && (
          <>
            {!picking && spaces.map(({ key, x, y }) => x[1] - x[0] > 60 && y[1] - y[0] > 40 && <Label at={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, depth + 40]} height={text * 0.75} key={key} text={`${Math.round((x[1] - x[0]) * 10) / 10} × ${Math.round((y[1] - y[0]) * 10) / 10}`} />)}
            <Label at={[width / 2, height + text, depth]} height={text} text={`${width}`} />
            <Label at={[-text * 1.6, height / 2, depth]} height={text} text={`${height}`} />
            <Label at={[width + text * 1.4, 0, depth / 2]} height={text} text={`gł. ${depth}`} />
          </>
        )}
      </group>
    </Canvas>
  )
}
