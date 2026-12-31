import { Plus, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { edgeAt, itemCode, type Built, type Panel } from '@/lib/build'
import { board } from '@/lib/catalog'
import { CORE_CODES } from '@/lib/elements'
import { COVERS, HINGES, SIDE_LABELS, SIDES, type Addition, type Cabinet, type CabinetShape, type Catalog, type Design, type Edit, type Side, type Variable } from '@/lib/types'

import { Boards, Check, Select } from './CabinetPanel'
import { NumberField } from './NumberField'

/** Pole tekstowe, które zapisuje dopiero po Enterze albo wyjściu. */
export function TextField({ label, value, onChange, placeholder, mono, hint, optional }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; mono?: boolean; hint?: ReactNode; optional?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft === null) return
    setDraft(null)
    if ((draft.trim() || optional) && draft.trim() !== value) onChange(draft.trim())
  }
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[0.8125rem] font-medium">{label}</span>
      <input autoCapitalize="off" autoComplete="off" className={`field-input min-h-11 px-3 py-2 ${mono ? 'tabular' : ''}`} maxLength={160} onBlur={commit} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && commit()} placeholder={placeholder} spellCheck={false} value={draft ?? value} />
      {hint && <span className="mt-1 block text-xs text-ink-soft">{hint}</span>}
    </label>
  )
}

export function Variables({ list, onChange }: { list: Variable[]; onChange: (list: Variable[]) => void }) {
  const at = (index: number, data: Partial<Variable>) => onChange(list.map((item, position) => (position === index ? { ...item, ...data } : item)))
  return (
    <section>
      <h3 className="font-medium">Zmienne</h3>
      <p className="text-sm text-ink-soft">Własne wartości do formuł, np. „nisza” = 450. Działają też szerokość, wysokość i głębokość.</p>
      <ul className="mt-2 grid gap-2">
        {list.map((item, index) => (
          <li className="grid grid-cols-[1fr_1fr_auto] items-end gap-2" key={index}>
            <TextField label="Nazwa" onChange={(name) => /^\p{L}[\p{L}\p{N}_]*$/u.test(name) && at(index, { name })} value={item.name} />
            <TextField label="Wartość lub formuła" mono onChange={(value) => at(index, { value })} value={item.value} />
            <button aria-label={`Usuń zmienną ${item.name}`} className="icon-btn" onClick={() => onChange(list.filter((_, position) => position !== index))} type="button"><Trash2 aria-hidden="true" size={16} /></button>
          </li>
        ))}
      </ul>
      {list.length < 40 && (
        <button className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-4" onClick={() => onChange([...list, { name: `zmienna_${list.length + 1}`, value: '100' }])} type="button">
          <Plus aria-hidden="true" size={16} /> Dodaj zmienną
        </button>
      )}
    </section>
  )
}

const COVER_LABELS = { auto: 'Automatycznie', full: 'Cały', half: 'Do połowy', none: 'Do krawędzi' }
const fixed = (value: number) => String(Math.round(value * 10) / 10).replace('.', ',')

type Props = {
  cabinet: Cabinet
  design: Design
  catalog: Catalog
  built: Built
  addition: Addition | null
  /** Formatki objęte zaznaczeniem. */
  panels: Panel[]
  onAddition: (data: Partial<Addition>) => void
  onRename: (code: string) => void
  onEdit: (keys: string[], data: Partial<Edit>) => void
  onExplode: () => void
}

/** Właściwości zaznaczonego elementu: opis, położenie, wymiary, płyta i okleina. */
export function ElementPanel({ cabinet, design, catalog, built, addition, panels, onAddition, onRename, onEdit, onExplode }: Props) {
  const [panel] = panels
  const kind = addition?.kind
  const inSpace = addition && kind !== 'board'
  const editOf = (key: string) => cabinet.edits.find((edit) => edit.key === key)
  const present = new Set([...built.panels, ...built.hidden].map(({ code }) => code))
  const names = [
    ...CORE_CODES.filter((code) => code === 'wieniec_górny' || (present.has(code) && !code.startsWith('trawers'))),
    ...cabinet.additions.filter((item) => item.id !== addition?.id && (item.kind === 'partition' || item.kind === 'fixed')).flatMap((item) => Array.from({ length: item.count }, (_, index) => itemCode(item.code, index))),
  ]
  const same = panel && catalog.boards.filter((item) => (panel.role === 'back' ? item.use === 'back' : item.use === 'board') && item.thickness === panel.thickness)
  /** Zmiana okleiny dotyczy wszystkich zaznaczonych formatek, które mają tę krawędź. */
  const edging = (side: Side, value: string) => {
    const keys = panels.filter((item) => edgeAt(item, side)).map(({ key }) => key)
    onEdit(keys, { edging: { [side]: value || null } })
  }
  const fault = addition && built.faults[addition.id]
  return (
    <div className="grid gap-4">
      {fault && <p className="rounded-lg bg-notice px-3 py-2 text-sm" role="alert">{fault}</p>}
      {addition ? (
        <div className="grid grid-cols-2 gap-2">
          <TextField key={`${addition.id}-nazwa`} label="Nazwa na liście" onChange={(name) => onAddition({ name })} optional placeholder={panel?.name ?? 'domyślna'} value={addition.name} />
          <TextField key={`${addition.id}-kod-${addition.code}`} label="Nazwa w formułach" mono onChange={onRename} value={addition.code} />
        </div>
      ) : (
        panel && (
          <>
            <TextField key={panel.key} label="Nazwa na liście" onChange={(name) => onEdit([panel.key], { name })} optional placeholder={panel.name} value={editOf(panel.key)?.name ?? ''} />
            {panel.key.includes(':') && (
              <div className="rounded-lg border border-line px-3 py-2 text-sm">
                <p>Położenie tego elementu wynika z podziału szablonu.</p>
                <button className="min-h-11 font-medium underline underline-offset-4" onClick={onExplode} type="button">Rozłóż szablon na elementy</button>
              </div>
            )}
          </>
        )
      )}

      {addition && kind !== 'board' && kind !== 'rail' && (
        <div className="grid grid-cols-2 gap-2">
          <NumberField label={kind === 'doors' ? 'Skrzydła' : 'Ile sztuk'} max={kind === 'doors' ? 2 : 12} min={1} onChange={(count) => onAddition({ count: count ?? 1 })} unit="" value={addition.count} />
          {(kind === 'partition' || kind === 'fixed' || kind === 'shelf') && <NumberField label="Cofnięcie od przodu" max={1000} min={0} onChange={(setback) => onAddition({ setback: setback ?? 0 })} value={addition.setback} />}
          {kind === 'doors' && addition.count === 1 && (
            <Select label="Otwieranie" onChange={(hinge) => onAddition({ hinge: hinge as Addition['hinge'] })} value={addition.hinge}>
              {HINGES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </Select>
          )}
        </div>
      )}
      {addition && kind !== 'board' && kind !== 'doors' && (
        <div>
          <TextField
            hint={kind === 'drawers' ? 'Od dołu, po średniku, np. 140; 280. Reszta dzieli się po równo.' : kind === 'rail' ? 'Puste pole to 60 mm.' : 'Kolejne odstępy po średniku. Puste pole dzieli miejsce po równo.'}
            key={`${addition.id}-odstepy`}
            label={kind === 'partition' ? 'Światło od lewej' : kind === 'drawers' ? 'Wysokości frontów' : kind === 'rail' ? 'Od góry przestrzeni' : 'Światło od dołu'}
            mono
            onChange={(gaps) => onAddition({ gaps })}
            optional
            placeholder="po równo"
            value={addition.gaps}
          />
        </div>
      )}
      {addition && (kind === 'doors' || kind === 'drawers') && (
        <>
          <Select label="Montaż frontu" onChange={(value) => onAddition({ inset: value === 'inset' })} value={addition.inset ? 'inset' : 'overlay'}>
            <option value="overlay">Nakładany</option>
            <option value="inset">Wpuszczany między boki (zawias wpuszczany)</option>
          </Select>
          {!addition.inset && (
            <details>
              <summary className="min-h-11 py-2 text-[0.9375rem] font-medium">Nakładanie na sąsiednie elementy</summary>
              <div className="grid grid-cols-2 gap-2">
                {(['left', 'right', 'bottom', 'top'] as const).map((side) => (
                  <Select key={side} label={`Strona: ${SIDE_LABELS[side]}`} onChange={(value) => onAddition({ covers: { ...addition.covers, [side]: value as (typeof COVERS)[number] } })} value={addition.covers[side]}>
                    {COVERS.map((value) => <option key={value} value={value}>{COVER_LABELS[value]}</option>)}
                  </Select>
                ))}
              </div>
            </details>
          )}
        </>
      )}
      {addition && kind === 'board' && (
        <>
          <Select label="Płaszczyzna" onChange={(plane) => onAddition({ plane: plane as Addition['plane'], edged: plane === 'front' ? ['left', 'right', 'top', 'bottom'] : ['front'] })} value={addition.plane}>
            <option value="side">Pionowa, jak bok</option>
            <option value="flat">Pozioma, jak półka</option>
            <option value="front">Pionowa, jak front lub plecy</option>
          </Select>
          <div className="grid gap-2">
            {([['x', 'X, od lewej'], ['y', 'Y, od dołu'], ['z', 'Z, od przodu (w głąb z minusem)'], ['length', 'Długość'], ['width', 'Szerokość']] as const).map(([key, label]) => (
              <TextField key={`${addition.id}-${key}`} label={label} mono onChange={(value) => onAddition({ [key]: value })} value={addition[key]} />
            ))}
          </div>
          <Check checked={addition.joined} label="Połącz z elementami, których dotyka" onChange={(joined) => onAddition({ joined })} />
        </>
      )}
      {inSpace && (
        <details>
          <summary className="min-h-11 py-2 text-[0.9375rem] font-medium">Między czym stoi</summary>
          <div className="grid grid-cols-2 gap-2">
            {(['left', 'right', 'bottom', 'top'] as const).map((side) => (
              <TextField key={`${addition.id}-${side}-${addition[side]}`} label={`Strona: ${SIDE_LABELS[side]}`} mono onChange={(value) => onAddition({ [side]: value })} value={addition[side]} />
            ))}
          </div>
          <p className="mt-1 text-xs text-ink-soft">Nazwa elementu albo formuła położenia w milimetrach. Są tu: {names.join(', ')}.</p>
        </details>
      )}

      {panel && (
        <table className="tabular w-full border-y border-line text-sm">
          <tbody>
            {([
              ['Położenie X, Y, Z', `${fixed(panel.position[0])} · ${fixed(panel.position[1])} · ${fixed(panel.position[2] + panel.size[2] - cabinet.depth)}`],
              ['Długość × szerokość', `${fixed(panel.length)} × ${fixed(panel.width)}`],
              ['Grubość', fixed(panel.thickness)],
              ['Otwory', String(panel.drills.length)],
            ] as const).map(([label, value]) => (
              <tr className="border-b border-line last:border-0" key={label}>
                <th className="py-1.5 text-left font-normal text-ink-soft" scope="row">{label}</th>
                <td className="py-1.5 text-right font-medium">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {addition && kind !== 'rail' ? (
        <Select label="Płyta" onChange={(material) => onAddition({ material })} value={addition.material}>
          {kind === 'doors' || kind === 'drawers' ? <option value="front">Jak fronty szafki</option> : (
            <>
              <option value="carcass">Jak korpus</option>
              <option value="front">Jak fronty</option>
              {kind === 'board' && <option value="back">Jak plecy</option>}
            </>
          )}
          <Boards catalog={catalog} ordered={kind === 'doors' || kind === 'drawers'} />
        </Select>
      ) : (
        !addition && panel && same && same.length > 0 && (
          <Select label="Płyta" onChange={(material) => onEdit([panel.key], { material: material || null })} value={editOf(panel.key)?.material ?? ''}>
            <option value="">Domyślna</option>
            {same.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        )
      )}

      {panel && panel.role !== 'back' && !board(catalog, panel.materialId).ordered && (
        <section>
          <h3 className="mb-1 font-medium">Okleina</h3>
          <div className="grid grid-cols-2 gap-2">
            {SIDES.filter((side) => edgeAt(panel, side)).map((side) => (
              <Select key={side} label={`Krawędź: ${SIDE_LABELS[side]}`} onChange={(value) => edging(side, value)} value={panel.edging[edgeAt(panel, side)!] ?? ''}>
                <option value="">Bez okleiny</option>
                {catalog.edges.map((edge) => <option key={edge.id} value={edge.id}>{edge.name}</option>)}
              </Select>
            ))}
          </div>
        </section>
      )}
      {!addition && !panel && <p className="text-sm text-ink-soft">Wybierz element z listy albo kliknij go w widoku. Materiał frontu projektu: {board(catalog, design.materials.front).name}.</p>}
    </div>
  )
}

/** Wymiary i budowa korpusu, gdy nie jest zaznaczony żaden element. */
export function ShellPanel({ cabinet, catalog, onChange, onExplode }: { cabinet: Cabinet; catalog: Catalog; onChange: (data: Partial<CabinetShape>) => void; onExplode: () => void }) {
  const box = cabinet.kind !== 'panel' && cabinet.kind !== 'front'
  return (
    <div className="grid gap-4">
      <TextField label="Nazwa szafki" onChange={(name) => onChange({ name: name.slice(0, 80) })} value={cabinet.name} />
      <div className="grid grid-cols-3 gap-2">
        <NumberField label="Szerokość" max={4000} min={10} onChange={(value) => onChange({ width: value ?? cabinet.width })} unit="X" value={cabinet.width} />
        <NumberField label="Wysokość" max={3000} min={10} onChange={(value) => onChange({ height: value ?? cabinet.height })} unit="Y" value={cabinet.height} />
        <NumberField label="Głębokość" max={1200} min={10} onChange={(value) => onChange({ depth: value ?? cabinet.depth })} unit="Z" value={cabinet.depth} />
      </div>
      {box && cabinet.sections.length > 0 && (
        <div className="rounded-lg border border-line px-3 py-2 text-sm">
          <p>Ta szafka ma podział z szablonu. Po dodaniu pierwszego elementu sama rozłoży się na części, które można zmieniać osobno.</p>
          <button className="min-h-11 font-medium underline underline-offset-4" onClick={onExplode} type="button">Rozłóż teraz</button>
        </div>
      )}
      {box && (
        <div className="grid grid-cols-2 gap-2">
          <Select label="Góra korpusu" onChange={(value) => onChange({ top: value as Cabinet['top'] })} value={cabinet.top}>
            <option value="stretchers">Dwa trawersy</option>
            <option value="panel">Pełny wieniec</option>
          </Select>
          <Select label="Plecy" onChange={(value) => onChange({ back: value === 'tak' })} value={cabinet.back ? 'tak' : 'nie'}>
            <option value="tak">Pełne</option>
            <option value="nie">Bez pleców</option>
          </Select>
          <Select label="Korpus" onChange={(value) => onChange({ carcass: value || null })} value={cabinet.carcass ?? ''}>
            <option value="">Jak w projekcie</option>
            <Boards catalog={catalog} />
          </Select>
          <Select label="Fronty" onChange={(value) => onChange({ front: value || null })} value={cabinet.front ?? ''}>
            <option value="">Jak w projekcie</option>
            <Boards catalog={catalog} ordered />
          </Select>
        </div>
      )}
      {box && <Variables list={cabinet.variables} onChange={(variables) => onChange({ variables })} />}
    </div>
  )
}
