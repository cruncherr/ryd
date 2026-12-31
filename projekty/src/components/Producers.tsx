import { useState } from 'react'

import { BOARD_GROUPS, BOARD_LINES, boardFrom, DRAWER_SYSTEMS, WOODEN_DRAWER } from '@/lib/producers'
import type { Board, DrawerSystem } from '@/lib/types'
import { Button } from '@/ui/Button'

import { Check, Select } from './CabinetPanel'
import { NumberField } from './NumberField'

export const Suggestions = ({ id, names }: { id: string; names: string[] }) => (
  <datalist id={id}>
    {names.map((name) => <option key={name} value={name} />)}
  </datalist>
)

/** Dodaje do cennika płytę wybranego producenta z jego formatem arkusza. */
export function ProducerBoards({ onAdd }: { onAdd: (board: Board) => void }) {
  const [at, setAt] = useState(0)
  const [decor, setDecor] = useState('')
  const [color, setColor] = useState('#d9d5cc')
  const [grain, setGrain] = useState(false)
  const line = BOARD_LINES[at]!
  return (
    <div className="mt-4 rounded-[var(--radius-panel)] border border-line bg-surface p-5">
      <h3 className="font-medium">Dodaj płytę producenta</h3>
      <div className="mt-3 grid items-end gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1.4fr)_5rem_auto]">
        <label className="min-w-0">
          <span className="mb-1 block text-[0.8125rem] font-medium">Producent i kolekcja</span>
          <select className="select-arrow field-input min-h-11 px-3 py-2" onChange={(event) => setAt(Number(event.target.value))} value={at}>
            {BOARD_GROUPS.map((group) => (
              <optgroup key={group} label={group}>
                {BOARD_LINES.map((item, index) => item.group === group && <option key={index} value={index}>{item.producer} {item.line}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          <span className="mb-1 block text-[0.8125rem] font-medium">Dekor: numer i nazwa</span>
          <input className="field-input min-h-11 px-3 py-2" maxLength={60} onChange={(event) => setDecor(event.target.value)} placeholder="z wzornika producenta" value={decor} />
        </label>
        <label>
          <span className="mb-1 block text-[0.8125rem] font-medium">Kolor</span>
          <input className="h-11 w-full cursor-pointer rounded-[var(--radius-field)] border border-line-strong bg-surface p-1" onChange={(event) => setColor(event.target.value)} type="color" value={color} />
        </label>
        <Button className="h-11" onClick={() => { onAdd(boardFrom(line, decor, color, grain)); setDecor('') }} variant="secondary">Dodaj</Button>
      </div>
      <Check checked={grain} label="Rysunek drewna (nie obracać formatek)" onChange={setGrain} />
      <p className="tabular text-sm text-ink-soft">
        Arkusz {line.sheetLength} × {line.sheetWidth}, grubość {String(line.thickness).replace('.', ',')} mm. {line.check ? 'To format typowy, niepotwierdzony u producenta: sprawdź go w swojej hurtowni.' : 'Producent może mieć też inne formaty, zmienisz je na liście.'}
      </p>
    </div>
  )
}

const OWN = 'własny'

/** System szuflad i wymiary, z których program liczy dno oraz tył. */
export function DrawerFields({ drawer, onChange }: { drawer: DrawerSystem; onChange: (drawer: DrawerSystem) => void }) {
  const [backs, setBacks] = useState(drawer.backs.join(', '))
  const known = drawer.kind === 'wood' || DRAWER_SYSTEMS.some(({ name }) => name === drawer.name)
  const choose = (value: string) => {
    const next = value === '' ? WOODEN_DRAWER : (DRAWER_SYSTEMS.find(({ name }) => name === value) ?? { ...WOODEN_DRAWER, name: 'Własny system', kind: 'box' as const, confirmed: false })
    setBacks(next.backs.join(', '))
    onChange(next)
  }
  const set = (change: Partial<DrawerSystem>) => onChange({ ...drawer, confirmed: false, ...change })
  const complete = drawer.bottom !== null && drawer.back !== null && drawer.length !== null && drawer.backs.length > 0
  return (
    <div className="mt-4 grid gap-4">
      <Select className="block max-w-md" label="Rodzaj szuflad" onChange={choose} value={drawer.kind === 'wood' ? '' : known ? drawer.name : OWN}>
        <option value="">Skrzynia z płyty, prowadnice kulkowe</option>
        {DRAWER_SYSTEMS.map(({ name }) => <option key={name} value={name}>{name}</option>)}
        <option value={OWN}>Inny system z gotowymi bokami</option>
      </Select>
      {drawer.kind === 'box' && (
        <>
          <p className="max-w-[70ch] text-sm text-ink-soft">Boki kupujesz razem z prowadnicami, a program liczy dno i tył z płyty 16 mm. Wpisz wartości z karty producenta: o ile milimetrów element jest mniejszy od światła szafki albo od długości prowadnicy.</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {!known && (
              <label className="col-span-2 sm:col-span-5">
                <span className="mb-1 block text-[0.8125rem] font-medium">Nazwa systemu</span>
                <input className="field-input min-h-11 px-3 py-2" maxLength={80} onChange={(event) => onChange({ ...drawer, name: event.target.value })} required value={drawer.name} />
              </label>
            )}
            <NumberField empty label="Dno węższe o" max={300} onChange={(bottom) => set({ bottom })} placeholder="brak" value={drawer.bottom} />
            <NumberField empty label="Tył węższy o" max={300} onChange={(back) => set({ back })} placeholder="brak" value={drawer.back} />
            <NumberField empty label="Dno krótsze o" max={300} min={-100} onChange={(length) => set({ length })} placeholder="brak" value={drawer.length} />
            <label className="col-span-2">
              <span className="mb-1 block text-[0.8125rem] font-medium">Wysokości tyłu <span className="font-normal text-ink-soft">(mm)</span></span>
              <input
                className="field-input min-h-11 px-3 py-2"
                inputMode="text"
                onBlur={() => {
                  const list = [...new Set((backs.match(/\d+/g) ?? []).map(Number).filter((value) => value >= 30 && value <= 400))].slice(0, 8)
                  setBacks(list.join(', '))
                  if (list.join() !== drawer.backs.join()) set({ backs: list })
                }}
                onChange={(event) => setBacks(event.target.value)}
                placeholder="np. 84, 116, 199"
                value={backs}
              />
            </label>
          </div>
          {complete ? <Check checked={drawer.confirmed} label="Wymiary zgadzają się z kartą producenta" onChange={(confirmed) => onChange({ ...drawer, confirmed })} /> : <p className="font-medium text-danger">Bez wszystkich wartości rozpiska nie będzie miała den i tyłów szuflad.</p>}
        </>
      )}
    </div>
  )
}
