import { Plus, Trash2 } from 'lucide-react'

import { OPENING_KINDS, WALL_LABELS, WALLS, type Catalog, type Design, type Opening, type Wall } from '@/lib/types'

import { Boards, Check, Select } from './CabinetPanel'
import { NumberField } from './NumberField'

const START: Record<Opening['kind'], Pick<Opening, 'width' | 'height' | 'elevation' | 'depth'>> = {
  window: { width: 1200, height: 1300, elevation: 900, depth: 0 },
  door: { width: 900, height: 2050, elevation: 0, depth: 0 },
  obstacle: { width: 200, height: 2600, elevation: 0, depth: 200 },
}

type Props = { design: Design; onChange: (change: Partial<Design>) => void }

export function RoomPanel({ design, onChange }: Props) {
  const { room, openings } = design
  const at = (id: string, change: Partial<Opening>) => onChange({ openings: openings.map((item) => (item.id === id ? { ...item, ...change } : item)) })
  return (
    <div className="grid gap-5">
      <div className="max-w-56">
        <NumberField label="Takich samych kompletów" max={100} min={1} onChange={(copies) => onChange({ copies: copies ?? 1 })} unit="szt." value={design.copies} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <NumberField label="Ściana A" max={20000} min={300} onChange={(value) => onChange({ room: { ...room, width: value ?? room.width } })} value={room.width} />
        <NumberField label="Ściana B" max={20000} min={300} onChange={(value) => onChange({ room: { ...room, depth: value ?? room.depth } })} value={room.depth} />
        <NumberField label="Wysokość" max={6000} min={1000} onChange={(value) => onChange({ room: { ...room, height: value ?? room.height } })} value={room.height} />
      </div>
      <p className="text-sm text-ink-soft">A jest na wprost, B po prawej, C za plecami, D po lewej. Odległości mierz od lewej, stojąc przodem do ściany.</p>
      <ul className="grid gap-4">
        {openings.map((item) => (
          <li className="grid gap-2 border-t border-line pt-3" key={item.id}>
            <div className="flex items-end gap-2">
              <Select className="min-w-0 flex-1" label="Co" onChange={(kind) => at(item.id, { kind: kind as Opening['kind'] })} value={item.kind}>
                {OPENING_KINDS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
              <Select className="min-w-0 flex-1" label="Ściana" onChange={(wall) => at(item.id, { wall: wall as Wall })} value={item.wall}>
                {WALLS.map((wall) => (
                  <option key={wall} value={wall}>
                    {WALL_LABELS[wall]}
                  </option>
                ))}
              </Select>
              <button aria-label={`Usuń: ${OPENING_KINDS.find(({ value }) => value === item.kind)?.label}, ściana ${item.wall}`} className="icon-btn shrink-0" onClick={() => onChange({ openings: openings.filter(({ id }) => id !== item.id) })} type="button">
                <Trash2 aria-hidden="true" size={17} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <NumberField label="Od lewej" max={20000} onChange={(value) => at(item.id, { offset: value ?? 0 })} value={item.offset} />
              <NumberField label="Szerokość" max={10000} min={10} onChange={(value) => at(item.id, { width: value ?? item.width })} value={item.width} />
              <NumberField label="Wysokość" max={5000} min={10} onChange={(value) => at(item.id, { height: value ?? item.height })} value={item.height} />
              <NumberField label="Od podłogi" max={5000} onChange={(value) => at(item.id, { elevation: value ?? 0 })} value={item.elevation} />
              {item.kind === 'obstacle' && <NumberField label="Wystaje" max={3000} onChange={(value) => at(item.id, { depth: value ?? 0 })} value={item.depth} />}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-5">
        {OPENING_KINDS.map(({ value, label }) => (
          <button className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline underline-offset-4" key={value} onClick={() => onChange({ openings: [...openings, { id: crypto.randomUUID(), kind: value, wall: 'A', offset: 0, ...START[value] }] })} type="button">
            <Plus aria-hidden="true" size={15} /> {label.replace(/ \(.*/, '')}
          </button>
        ))}
      </div>
    </div>
  )
}

export function MaterialsPanel({ design, catalog, onChange }: Props & { catalog: Catalog }) {
  const { materials } = design
  const set = (key: keyof Design['materials']) => (value: string) => onChange({ materials: { ...materials, [key]: value } })
  const boards = (use: 'back' | 'worktop') => catalog.boards.filter((board) => board.use === use).map((board) => <option key={board.id} value={board.id}>{board.name}</option>)
  const edges = catalog.edges.map((edge) => <option key={edge.id} value={edge.id}>{edge.name}</option>)
  return (
    <div className="grid gap-3">
      <Select label="Korpusy" onChange={set('carcass')} value={materials.carcass}><Boards catalog={catalog} /></Select>
      <Select label="Fronty" onChange={set('front')} value={materials.front}><Boards catalog={catalog} ordered /></Select>
      <Select label="Plecy i dna szuflad" onChange={set('back')} value={materials.back}>{boards('back')}</Select>
      <Select label="Blat" onChange={set('worktop')} value={materials.worktop}>{boards('worktop')}</Select>
      <Select label="Obrzeże korpusów" onChange={set('edge')} value={materials.edge}>{edges}</Select>
      <Select label="Obrzeże frontów" onChange={set('frontEdge')} value={materials.frontEdge}>{edges}</Select>
      <Select label="Łączenie korpusów" onChange={(value) => onChange({ joint: value as Design['joint'] })} value={design.joint}>
        <option value="confirmat">Konfirmaty</option>
        <option value="dowel">Kołki</option>
      </Select>
      <Check checked={design.handles} label="Uchwyty na frontach" onChange={(handles) => onChange({ handles })} />
      <Accessories catalog={catalog} design={design} onChange={onChange} />
      <p className="text-sm text-ink-soft">Płyty i akcesoria dodane później do cennika pobierzesz przyciskiem na stronie Wycena.</p>
    </div>
  )
}

function Accessories({ design, catalog, onChange }: Props & { catalog: Catalog }) {
  const { accessories } = design
  const free = catalog.accessories.filter(({ id }) => !accessories.some((item) => item.id === id))
  if (catalog.accessories.length === 0) return null
  return (
    <fieldset className="border-t border-line pt-3">
      <legend className="font-medium">Akcesoria</legend>
      <ul className="grid gap-3">
        {accessories.map(({ id, quantity }) => {
          const name = catalog.accessories.find((item) => item.id === id)?.name ?? 'Akcesorium'
          return (
            <li className="flex items-end gap-2" key={id}>
              <NumberField className="min-w-0 flex-1" label={name} max={999} min={1} onChange={(value) => onChange({ accessories: accessories.map((item) => (item.id === id ? { ...item, quantity: value ?? 1 } : item)) })} unit="szt." value={quantity} />
              <button aria-label={`Usuń: ${name}`} className="icon-btn shrink-0" onClick={() => onChange({ accessories: accessories.filter((item) => item.id !== id) })} type="button">
                <Trash2 aria-hidden="true" size={17} />
              </button>
            </li>
          )
        })}
      </ul>
      {free.length > 0 && (
        <Select className="mt-2 block" label="Dodaj z cennika" onChange={(id) => id && onChange({ accessories: [...accessories, { id, quantity: 1 }] })} value="">
          <option value="">Wybierz…</option>
          {free.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Select>
      )}
    </fieldset>
  )
}
