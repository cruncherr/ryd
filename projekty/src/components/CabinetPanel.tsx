import { ArrowDown, ArrowUp, PencilRuler, Plus, Save, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'

import { canCover } from '@/lib/build'
import { CABINET_KINDS, HINGES, SECTION_KINDS, WALL_LABELS, WALLS, type Cabinet, type Catalog, type Section, type SectionKind, type Wall } from '@/lib/types'

import { NumberField } from './NumberField'

export function Select({ label, value, onChange, children, className }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode; className?: string }) {
  return (
    <label className={className ?? 'block min-w-0'}>
      <span className="mb-1 block text-[0.8125rem] font-medium">{label}</span>
      <select className="select-arrow field-input min-h-11 px-3 py-2" onChange={(event) => onChange(event.target.value)} value={value}>
        {children}
      </select>
    </label>
  )
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem]">
      <input checked={checked} className="size-5 shrink-0 accent-brand" onChange={(event) => onChange(event.target.checked)} type="checkbox" />
      {label}
    </label>
  )
}

/** Korpusu nie robi się z materiału zamawianego na wymiar. */
export const Boards = ({ catalog, ordered = false }: { catalog: Catalog; ordered?: boolean }) =>
  catalog.boards.filter((board) => board.use === 'board' && (ordered || !board.ordered)).map((board) => (
    <option key={board.id} value={board.id}>
      {board.name}
    </option>
  ))

function SectionRow({ section, index, count, coverable, onChange, onMove, onRemove }: { section: Section; index: number; count: number; coverable: boolean; onChange: (change: Partial<Section>) => void; onMove: (by: number) => void; onRemove: () => void }) {
  const name = `sekcja ${index + 1}`
  const { kind } = section
  return (
    <li className="border-t border-line py-3">
      <div className="flex items-end gap-1">
        <Select className="min-w-0 flex-1" label={`Sekcja ${index + 1} od dołu`} onChange={(value) => onChange({ kind: value as SectionKind, count: value === 'doors' ? 1 : value === 'drawers' ? 2 : 0, ...(value === 'niche' ? { height: section.height ?? 595, shelves: 0 } : {}) })} value={kind}>
          {SECTION_KINDS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <button aria-label={`Wyżej: ${name}`} className="icon-btn shrink-0 disabled:opacity-30" disabled={index === count - 1} onClick={() => onMove(1)} type="button">
          <ArrowUp aria-hidden="true" size={17} />
        </button>
        <button aria-label={`Niżej: ${name}`} className="icon-btn shrink-0 disabled:opacity-30" disabled={index === 0} onClick={() => onMove(-1)} type="button">
          <ArrowDown aria-hidden="true" size={17} />
        </button>
        <button aria-label={`Usuń: ${name}`} className="icon-btn shrink-0 disabled:opacity-30" disabled={count === 1} onClick={onRemove} type="button">
          <Trash2 aria-hidden="true" size={17} />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <NumberField empty label="Wysokość" max={3000} min={50} onChange={(height) => onChange({ height })} placeholder="reszta" value={section.height} />
        {(kind === 'doors' || kind === 'drawers') && <NumberField label={kind === 'doors' ? 'Skrzydła' : 'Szuflady'} max={8} min={1} onChange={(value) => onChange({ count: value ?? 1 })} unit="" value={section.count} />}
        {(kind === 'doors' || kind === 'open') && <NumberField label="Półki" max={12} onChange={(value) => onChange({ shelves: value ?? 0 })} unit="" value={section.shelves} />}
      </div>
      {kind === 'doors' && section.count === 1 && (
        <Select className="mt-2 block" label="Otwieranie" onChange={(value) => onChange({ hinge: value as Section['hinge'] })} value={section.hinge}>
          {HINGES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </Select>
      )}
      {coverable && <Check checked={section.cover} label="Drzwi zasłaniają też sekcję pod spodem" onChange={(cover) => onChange({ cover })} />}
      {(kind === 'doors' || kind === 'open') && <Check checked={section.rail} label="Drążek na ubrania" onChange={(rail) => onChange({ rail })} />}
    </li>
  )
}

/** Właściwości zaznaczonej szafki. */
export function CabinetPanel({ cabinet, catalog, onChange, onOpen, onSave }: { cabinet: Cabinet; catalog: Catalog; onChange: (change: Partial<Cabinet>) => void; onOpen: () => void; onSave: () => void }) {
  const { sections, kind } = cabinet
  const box = kind === 'base' || kind === 'wall' || kind === 'tall'
  const sectionAt = (index: number, change: Partial<Section>) => onChange({ sections: sections.map((item, at) => (at === index ? { ...item, ...change } : item)) })
  const moveSection = (index: number, by: number) => {
    const next = [...sections]
    const [item] = next.splice(index, 1)
    next.splice(index + by, 0, item!)
    onChange({ sections: next })
  }
  const number = (label: string, key: 'width' | 'height' | 'depth' | 'offset' | 'elevation' | 'gap' | 'blind', min: number, max: number) => <NumberField label={label} max={max} min={min} onChange={(value) => onChange({ [key]: value ?? min })} unit="" value={cabinet[key]} />
  return (
    <div className="grid gap-4">
      <button className="btn h-11 bg-ink px-4 text-sm text-paper" onClick={onOpen} type="button">
        <PencilRuler aria-hidden="true" size={16} strokeWidth={1.75} /> Edytuj szafkę
      </button>
      <label>
        <span className="mb-1 block text-[0.8125rem] font-medium">Nazwa szafki</span>
        <input className="field-input min-h-11 px-3 py-2" defaultValue={cabinet.name} key={cabinet.id} maxLength={80} onBlur={(event) => event.target.value.trim() && event.target.value.trim() !== cabinet.name && onChange({ name: event.target.value.trim() })} />
      </label>
      <div className="grid grid-cols-3 gap-2">
        {number('Szerokość', 'width', 10, 4000)}
        {number('Wysokość', 'height', 10, 3000)}
        {number('Głębokość', 'depth', 10, 1200)}
      </div>
      <Select label="Ściana" onChange={(wall) => onChange({ wall: wall as Wall })} value={cabinet.wall}>
        {WALLS.map((wall) => (
          <option key={wall} value={wall}>
            {WALL_LABELS[wall]}
          </option>
        ))}
      </Select>
      <div className="grid grid-cols-3 gap-2">
        {number('Od lewej', 'offset', 0, 20000)}
        {number('Od podłogi', 'elevation', 0, 3000)}
        {number('Od ściany', 'gap', 0, 10000)}
      </div>
      {box && sections.length === 0 && cabinet.additions.length > 0 && <p className="text-sm text-ink-soft">Wnętrze składa się z osobnych elementów ({cabinet.additions.length}). Zmienisz je w edytorze szafki.</p>}
      {box && (sections.length > 0 || cabinet.additions.length === 0) && (
        <section>
          <h3 className="font-medium">Podział szafki</h3>
          <ul className="mt-2">
            {sections.map((section, index) => (
              <SectionRow count={sections.length} coverable={canCover(sections, index)} index={index} key={section.id} onChange={(change) => sectionAt(index, change)} onMove={(by) => moveSection(index, by)} onRemove={() => onChange({ sections: sections.filter((_, at) => at !== index) })} section={section} />
            )).reverse()}
          </ul>
          {sections.length < 8 && (
            <button className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-4" onClick={() => onChange({ sections: [...sections, { id: crypto.randomUUID(), kind: 'open', height: 300, count: 0, shelves: 0, hinge: 'left', rail: false, cover: false }] })} type="button">
              <Plus aria-hidden="true" size={16} /> Dodaj sekcję u góry
            </button>
          )}
        </section>
      )}
      <details className="border-t border-line pt-3">
        <summary className="min-h-11 py-2 font-medium">Więcej ustawień</summary>
        <div className="mt-2 grid gap-3">
          <Select label="Rodzaj" onChange={(value) => onChange({ kind: value as Cabinet['kind'] })} value={kind}>
            {CABINET_KINDS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          {box && (
            <>
              <Select label="Korpus" onChange={(value) => onChange({ carcass: value || null })} value={cabinet.carcass ?? ''}>
                <option value="">Jak w całym projekcie</option>
                <Boards catalog={catalog} />
              </Select>
              <Select label="Góra korpusu" onChange={(value) => onChange({ top: value as Cabinet['top'] })} value={cabinet.top}>
                <option value="stretchers">Dwa trawersy</option>
                <option value="panel">Pełny wieniec</option>
              </Select>
              <div className="grid grid-cols-2 gap-2">
                {number('Ślepa część', 'blind', 0, 1200)}
                <Select label="Strona ślepa" onChange={(value) => onChange({ blindSide: value as Cabinet['blindSide'] })} value={cabinet.blindSide}>
                  <option value="left">Lewa</option>
                  <option value="right">Prawa</option>
                </Select>
              </div>
              <Check checked={cabinet.back} label="Plecy" onChange={(back) => onChange({ back })} />
            </>
          )}
          <Select label="Front" onChange={(value) => onChange({ front: value || null })} value={cabinet.front ?? ''}>
            <option value="">Jak w całym projekcie</option>
            <Boards catalog={catalog} ordered />
          </Select>
          <Check checked={cabinet.worktop} label="Blat nad tą szafką" onChange={(worktop) => onChange({ worktop })} />
        </div>
      </details>
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <button className="btn h-11 border border-line-strong px-4 text-sm" onClick={onSave} type="button">
          <Save aria-hidden="true" size={16} strokeWidth={1.75} /> Zapisz do biblioteki
        </button>
      </div>
    </div>
  )
}
