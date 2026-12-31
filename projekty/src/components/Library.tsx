import { Search, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { cn } from '@/lib/cn'
import { norm } from '@/lib/formula'
import { LIBRARY, VARIANTS } from '@/lib/library'
import type { SavedCabinet } from '@/lib/store'
import { WALL_LABELS, WALLS, type CabinetShape, type Catalog, type Design, type Wall } from '@/lib/types'
import { confirmTwice } from '@/ui/action'

import { Thumb } from './CabinetFace'
import { Select } from './CabinetPanel'
import { NumberField } from './NumberField'

type Props = {
  catalog: Catalog
  materials: Design['materials']
  own: SavedCabinet[]
  wall: Wall
  onWall: (wall: Wall) => void
  /** Nazwa szafki, którą wybrany mebel ma zastąpić. */
  replacing: string | null
  onCancelReplace: () => void
  onInsert: (shape: CabinetShape) => void
  onDelete: (id: number) => void
}

/** Biblioteka: grupy, szukanie, miniatury i wymiary do zmiany jeszcze przed wstawieniem. */
export function Library({ catalog, materials, own, wall, onWall, replacing, onCancelReplace, onInsert, onDelete }: Props) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('')
  const [picked, setPicked] = useState<{ key: string; shape: CabinetShape; widths?: number[]; heights?: number[] } | null>(null)
  const items = [...own.map(({ id, shape, name }) => ({ key: `wlasna-${id}`, group: 'Własne', shape: { ...shape, name }, id, widths: undefined, heights: undefined })), ...LIBRARY.map((item) => ({ ...item, widths: item.widths, heights: item.heights, id: null }))]
  const groups = [...new Set(items.map((item) => item.group))]
  const words = norm(query).split(/\s+/).filter(Boolean)
  const shown = items.filter((item) => (words.length > 0 ? words.every((word) => norm(`${item.shape.name} ${item.group}`).includes(word)) : !group || item.group === group))
  const insert = () => picked && onInsert(picked.shape)
  const size = (label: string, key: 'width' | 'height' | 'depth', max: number) => picked && <NumberField label={label} max={max} min={10} onChange={(value) => setPicked({ ...picked, shape: { ...picked.shape, [key]: value ?? picked.shape[key] } })} unit="" value={picked.shape[key]} />
  const chips = (label: string, key: 'width' | 'height', values: number[] | undefined) => picked && values && values.length > 1 && (
    <div aria-label={`${label} w mm`} className="scroll-row !my-0 flex gap-1" role="group">
      {values.map((value) => <button aria-pressed={picked.shape[key] === value} className={cn('tabular min-h-9 shrink-0 rounded-md px-2 text-[0.8125rem] font-medium', picked.shape[key] === value ? 'bg-ink text-paper' : 'bg-ink/7 hover:bg-ink/12')} key={value} onClick={() => setPicked({ ...picked, shape: { ...picked.shape, [key]: value } })} type="button">{value}</button>)}
    </div>
  )
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="grid gap-2 border-b border-line p-3">
        {replacing && (
          <p className="rounded-lg bg-notice px-3 py-2 text-sm">
            Wybierz mebel, który zastąpi „{replacing}”. Wymiary zostaną te same.{' '}
            <button className="underline underline-offset-4" onClick={onCancelReplace} type="button">Anuluj</button>
          </p>
        )}
        <label className="relative block">
          <span className="sr-only">Szukaj w bibliotece</span>
          <Search aria-hidden="true" className="absolute top-1/2 left-3 -translate-y-1/2 text-ink-soft" size={16} />
          <input className="field-input min-h-11 py-2 pr-3 pl-9" onChange={(event) => setQuery(event.target.value)} placeholder="Szukaj, np. piekarnik" type="search" value={query} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <Select label="Grupa" onChange={setGroup} value={group}>
            <option value="">Wszystkie</option>
            {groups.map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Select label="Na ścianę" onChange={(value) => onWall(value as Wall)} value={wall}>
            {WALLS.map((value) => <option key={value} value={value}>{WALL_LABELS[value]}</option>)}
          </Select>
        </div>
      </div>
      <ul aria-label="Meble w bibliotece" className="min-h-0 flex-1 overflow-y-auto max-lg:max-h-96">
        {shown.map(({ key, shape, id, widths, heights }) => (
          <li className="flex items-center border-b border-line" key={key}>
            <button aria-pressed={picked?.key === key} className={cn('flex min-h-16 min-w-0 flex-1 items-center gap-3 px-3 text-left text-sm', picked?.key === key ? 'bg-ink/7' : 'hover:bg-ink/4')} onClick={() => setPicked({ key, shape, ...(widths && { widths }), ...(heights && { heights }) })} onDoubleClick={() => onInsert(shape)} type="button">
              <Thumb catalog={catalog} materials={materials} shape={shape} />
              <span className="min-w-0">
                <span className="block leading-snug">{shape.name}</span>
                <span className="tabular block text-xs text-ink-soft">{widths && widths.length > 1 ? `${widths[0]}–${widths[widths.length - 1]}` : shape.width} × {shape.height} × {shape.depth}</span>
              </span>
            </button>
            {id !== null && (
              <button aria-label={`Usuń z biblioteki: ${shape.name}`} className="icon-btn text-ink-soft" onClick={() => confirmTwice(`Usunąć „${shape.name}” z biblioteki? Szafki w projektach zostaną.`) && onDelete(id)} type="button">
                <Trash2 aria-hidden="true" size={16} strokeWidth={1.7} />
              </button>
            )}
          </li>
        ))}
        {shown.length > 0 && !group && words.length === 0 && <li className="p-3 text-xs text-ink-soft">{LIBRARY.length} mebli w {VARIANTS} typowych rozmiarach. Każdy inny wymiar też można wpisać.</li>}
        {shown.length === 0 && <li className="p-4 text-sm text-ink-soft">Nic nie pasuje do „{query}”.</li>}
      </ul>
      {picked && (
        <div className="grid gap-2 border-t border-line-strong p-3">
          {!replacing && chips('Szerokość', 'width', picked.widths)}
          {!replacing && chips('Wysokość', 'height', picked.heights)}
          {!replacing && (
            <div className="grid grid-cols-3 gap-2">
              {size('Szer.', 'width', 4000)}
              {size('Wys.', 'height', 3000)}
              {size('Głęb.', 'depth', 1200)}
            </div>
          )}
          <button className="btn h-11 bg-ink px-4 text-sm text-paper" onClick={insert} type="button">{replacing ? 'Zastąp' : 'Wstaw do projektu'}</button>
        </div>
      )}
    </div>
  )
}
