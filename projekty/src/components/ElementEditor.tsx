import { AlignVerticalSpaceAround, ArrowLeft, Box, Check as CheckIcon, Copy, Columns2, DoorClosed, DoorOpen, Drill, Eye, EyeOff, GalleryVertical, LayoutPanelTop, Minus, PanelBottomOpen, PanelLeft, PanelRight, PanelTopOpen, PencilRuler, Redo2, Rows2, Rows3, ScanLine, Shirt, Square, Trash2, Undo2, X, ZoomIn, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { additionName, buildCabinet, type Panel } from '@/lib/build'
import { cn } from '@/lib/cn'
import { dependents, explode, newAddition, renameCode, spacesOf, type Space } from '@/lib/elements'
import { plural } from '@/lib/text'
import type { Addition, AdditionKind, Cabinet, CabinetShape, Catalog, Design, Edit } from '@/lib/types'
import { confirmTwice } from '@/ui/action'
import { Spinner } from '@/ui/Button'
import dynamic from '@/ui/later'

import { ElementPanel, ShellPanel } from './ElementPanel'
import type { Aim, Side3d } from './ElementScene'
import { EDGE_COLORS, type Look } from './look'
import { Divider, Ribbon, Tool } from './Ribbon'

const ElementScene = dynamic(() => import('./ElementScene'), { ssr: false, loading: () => <div className="grid h-full place-items-center"><Spinner className="size-6" /></div> })

const TABS = [
  { value: 'add', label: 'Dodawanie' },
  { value: 'edit', label: 'Edytuj' },
  { value: 'view', label: 'Widok' },
] as const

type Insert = { key: string; label: string; icon: LucideIcon; hint: string; data: Partial<Addition> & { kind: AdditionKind } }
const INSERTS: Insert[] = [
  { key: 'partition', label: 'Przegroda', icon: Columns2, hint: 'Wskaż, gdzie ma stanąć przegroda.', data: { kind: 'partition' } },
  { key: 'shelf', label: 'Półka', icon: Minus, hint: 'Wskaż wysokość półki.', data: { kind: 'shelf' } },
  { key: 'fixed', label: 'Półka stała', icon: Rows2, hint: 'Wskaż wysokość półki stałej.', data: { kind: 'fixed' } },
  { key: 'shelves', label: 'Wiele półek', icon: Rows3, hint: 'Wskaż przestrzeń. Półki rozłożą się po równo, a ich liczbę zmienisz obok.', data: { kind: 'shelf', count: 3 } },
  { key: 'left', label: 'Drzwi lewe', icon: PanelLeft, hint: 'Wskaż przestrzeń, którą zasłonią drzwi.', data: { kind: 'doors', hinge: 'left' } },
  { key: 'right', label: 'Drzwi prawe', icon: PanelRight, hint: 'Wskaż przestrzeń, którą zasłonią drzwi.', data: { kind: 'doors', hinge: 'right' } },
  { key: 'double', label: 'Podwójne', icon: DoorClosed, hint: 'Wskaż przestrzeń, którą zasłonią drzwi.', data: { kind: 'doors', count: 2 } },
  { key: 'flap', label: 'Klapa', icon: PanelTopOpen, hint: 'Wskaż przestrzeń, którą zasłoni klapa.', data: { kind: 'doors', hinge: 'up' } },
  { key: 'pullout', label: 'Cargo', icon: PanelBottomOpen, hint: 'Wskaż przestrzeń na kosz wysuwany.', data: { kind: 'doors', hinge: 'none' } },
  { key: 'drawers', label: 'Szuflady', icon: GalleryVertical, hint: 'Wskaż przestrzeń na szuflady.', data: { kind: 'drawers', count: 3 } },
  { key: 'rail', label: 'Drążek', icon: Shirt, hint: 'Wskaż przestrzeń na drążek.', data: { kind: 'rail' } },
]
const VIEWS: Array<{ value: Side3d; label: string }> = [{ value: 'P', label: 'Perspektywa' }, { value: 'N', label: 'Od frontu' }, { value: 'B', label: 'Z boku' }, { value: 'T', label: 'Z góry' }]

type Props = {
  cabinet: Cabinet
  number: number
  design: Design
  catalog: Catalog
  canUndo: boolean
  canRedo: boolean
  undo: () => void
  redo: () => void
  onChange: (next: Cabinet) => void
  onDone: () => void
  /** Wraca do szafki sprzed wejścia do edytora. */
  onDiscard: () => void
  changed: boolean
}

/** Edytor jednej szafki: drzewo elementów, dodawanie w przestrzeniach, właściwości i formuły. */
export function ElementEditor({ cabinet, number, design, catalog, canUndo, canRedo, undo, redo, onChange, onDone, onDiscard, changed }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('add')
  const [view, setView] = useState<Side3d>('P')
  const [look, setLook] = useState<Look>('solid')
  const [outline, setOutline] = useState(true)
  const [fronts, setFronts] = useState(true)
  const [sizes, setSizes] = useState(true)
  const [reset, setReset] = useState(0)
  const [insert, setInsert] = useState<Insert | null>(null)
  const [picked, setPicked] = useState<{ addition: string | null; panel: string | null }>({ addition: null, panel: null })

  const built = useMemo(() => buildCabinet(cabinet, design, catalog), [cabinet, design, catalog])
  /** Przestrzenie widać tak, jakby szablon był już rozłożony: wtedy półki stałe mają swoje nazwy. */
  const spaces = useMemo(() => {
    let id = 0
    const free = explode(cabinet, design, catalog, () => `podglad-${(id += 1)}`)
    return spacesOf(free === cabinet ? built : buildCabinet(free, design, catalog), cabinet)
  }, [cabinet, design, catalog, built])
  const everything = [...built.panels, ...built.hidden]
  const addition = cabinet.additions.find(({ id }) => id === picked.addition) ?? null
  const selected = everything.filter((panel) => (picked.panel ? panel.key === picked.panel : addition ? panel.addition === addition.id : false))
  const box = cabinet.kind !== 'panel' && cabinet.kind !== 'front'
  const hiddenKeys = new Set(built.hidden.map(({ key }) => key))

  const patch = (data: Partial<CabinetShape>) => onChange({ ...cabinet, ...data })
  const free = () => explode(cabinet, design, catalog)
  const edit = (keys: string[], data: Partial<Edit>, from: Cabinet = cabinet) => {
    const edits = [...from.edits]
    for (const key of keys) {
      const index = edits.findIndex((item) => item.key === key)
      const old = edits[index] ?? { key, hidden: false, name: '', material: null, edging: {} }
      const next = { ...old, ...data, edging: { ...old.edging, ...data.edging } }
      if (index < 0) edits.push(next)
      else edits[index] = next
    }
    // Wpis bez żadnej zmiany nie jest potrzebny.
    onChange({ ...from, edits: edits.filter((item) => item.hidden || item.name || item.material || Object.keys(item.edging).length > 0) })
  }
  const changeAddition = (id: string, data: Partial<Addition>) => patch({ additions: cabinet.additions.map((item) => (item.id === id ? { ...item, ...data } : item)) })
  const put = (data: Partial<Addition> & { kind: AdditionKind }) => {
    const base = free()
    if (base.additions.length >= 80) return void toast.error('Szafka może mieć najwyżej 80 dodanych elementów.')
    const next = newAddition(base.additions, data)
    onChange({ ...base, additions: [...base.additions, next] })
    setPicked({ addition: next.id, panel: null })
    setInsert(null)
  }
  /** Kliknięcie blisko środka znaczy „po środku”; inaczej światło zaokrąglamy do 10 mm. */
  const aim = (space: Space, x: number, y: number): (Aim & { gaps: string }) | null => {
    if (!insert || (insert.data.count ?? 1) !== 1 || !['partition', 'shelf', 'fixed'].includes(insert.data.kind)) return null
    const thickness = built.panels.find(({ code }) => code === 'bok_lewy')?.size[0] ?? 18
    const across = insert.data.kind === 'partition'
    const [from, to, at] = across ? [space.x[0], space.x[1], x] : [space.y[0], space.y[1], y]
    const light = Math.max(0, Math.round((at - from - thickness / 2) / 10) * 10)
    const middle = Math.abs(at - (from + to) / 2) < Math.max(25, (to - from) * 0.04)
    const gap = middle ? (to - from - thickness) / 2 : Math.min(light, Math.max(0, Math.round(to - from - thickness)))
    return { axis: across ? 0 : 1, at: from + gap, thickness, label: middle ? 'po środku' : String(gap), gaps: middle ? '' : String(gap) }
  }
  const place = (space: Space, x: number, y: number) => {
    if (!insert) return
    const { left, right, bottom, top } = space
    put({ ...insert.data, left, right, bottom, top, gaps: aim(space, x, y)?.gaps ?? '' })
  }
  const start = (item: Insert) => {
    if (insert?.key === item.key) return setInsert(null)
    if (item.data.kind === 'doors' || item.data.kind === 'drawers') setFronts(true)
    const [only] = spaces
    const needsPoint = ['partition', 'shelf', 'fixed'].includes(item.data.kind) && (item.data.count ?? 1) === 1
    if (spaces.length === 1 && only && !needsPoint) {
      const { left, right, bottom, top } = only
      return put({ ...item.data, left, right, bottom, top })
    }
    if (spaces.length === 0) return void toast.error('W tej szafce nie ma wolnej przestrzeni.')
    setInsert(item)
  }
  const pick = (key: string | null) => {
    const panel = everything.find((item) => item.key === key)
    setPicked({ addition: panel?.addition ?? null, panel: key })
  }
  const remove = () => {
    if (addition) {
      const gone = new Set([addition.id])
      const names: string[] = []
      for (const id of gone) for (const item of dependents(cabinet, id)) if (!gone.has(item.id)) (gone.add(item.id), names.push(item.code))
      if (names.length > 0 && !confirmTwice(`Od „${addition.code}” zależą: ${names.join(', ')}. Usunąć razem z nimi?`)) return
      patch({ additions: cabinet.additions.filter(({ id }) => !gone.has(id)), edits: cabinet.edits.filter(({ key }) => ![...gone].some((id) => key.startsWith(`${id}:`))) })
      setPicked({ addition: null, panel: null })
    } else if (selected.length > 0) edit(selected.map(({ key }) => key), { hidden: true })
  }
  const duplicate = () => {
    if (!addition) return
    const { id: _id, code: _code, ...copy } = addition
    if (addition.kind === 'board') put({ ...copy, y: `${addition.y} + 100` })
    else if (addition.kind !== 'rail') changeAddition(addition.id, { count: Math.min(addition.kind === 'doors' ? 2 : 12, addition.count + 1), gaps: '' })
  }
  const discard = () => (!changed || confirmTwice('Odrzucić zmiany w tej szafce?')) && onDiscard()

  const frame = useRef<HTMLElement>(null)
  useEffect(() => {
    frame.current?.scrollIntoView({ block: 'start' })
  }, [])
  const tree = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Zaznaczony element ma być widoczny na liście, ale strona ma zostać na miejscu.
    const box = tree.current
    const line = box?.querySelector('[aria-pressed=true]')?.parentElement
    if (!box || !line) return
    const [outer, inner] = [box.getBoundingClientRect(), line.getBoundingClientRect()]
    if (inner.top < outer.top || inner.bottom > outer.bottom) box.scrollTop += inner.top - outer.top - outer.height / 2
  }, [picked])
  const keys = useRef<(event: KeyboardEvent) => void>(() => undefined)
  useEffect(() => {
    keys.current = (event) => {
      if ((event.target as HTMLElement).closest?.('input, textarea, select')) return
      const key = event.key.toLowerCase()
      if (event.ctrlKey || event.metaKey) {
        if (key !== 'z' && key !== 'y') return
        event.preventDefault()
        return key === 'y' || event.shiftKey ? redo() : undo()
      }
      if (event.altKey) return
      if (key === 'escape') return insert ? setInsert(null) : setPicked({ addition: null, panel: null })
      if (key === 'delete') return remove()
      const side = VIEWS.find(({ value }) => value.toLowerCase() === key)
      if (side) setView(side.value)
      else if (key === 'w') setLook(look === 'drills' ? 'solid' : 'drills')
    }
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => keys.current(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  const row = (label: string, code: string, active: boolean, onPick: () => void, items: Panel[], options: { child?: boolean; fault?: boolean } = {}) => {
    const off = items.length > 0 && items.every(({ key }) => hiddenKeys.has(key))
    return (
      <div className={cn('flex items-center border-b border-line', active ? 'bg-ink/8' : 'hover:bg-ink/4')}>
        <button aria-pressed={active} className={cn('flex min-h-10 min-w-0 flex-1 items-center gap-2 py-1 pr-1 text-left text-sm', options.child ? 'pl-7' : 'pl-3', off && 'text-ink-soft line-through')} onClick={onPick} type="button">
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {options.fault && <span className="shrink-0 rounded bg-danger px-1.5 text-xs text-paper">błąd</span>}
          <span className="shrink-0 truncate text-xs text-ink-soft">{code}</span>
        </button>
        {items.length > 0 && (
          <button aria-label={`${off ? 'Pokaż' : 'Ukryj'}: ${label}`} className="grid size-10 shrink-0 place-items-center text-ink-soft" onClick={() => edit(items.map(({ key }) => key), { hidden: !off })} title="Ukryty element nie idzie do rozpiski ani wyceny" type="button">
            {off ? <EyeOff aria-hidden="true" size={15} /> : <Eye aria-hidden="true" size={15} />}
          </button>
        )}
      </div>
    )
  }
  const core = everything.filter((panel) => !panel.addition && !panel.key.includes(':'))
  const patterned = everything.filter((panel) => !panel.addition && panel.key.includes(':'))
  const sizeOf = (panel: Panel) => `${Math.round(panel.length)} × ${Math.round(panel.width)}`

  return (
    <section aria-label={`Edytor szafki ${cabinet.name}`} className="scroll-mt-2 overflow-hidden rounded-[var(--radius-panel)] border border-line-strong bg-paper" ref={frame}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-ink px-3 py-2 text-paper">
        <button className="inline-flex min-h-11 min-w-0 items-center gap-2 text-left font-medium" onClick={onDone} type="button">
          <ArrowLeft aria-hidden="true" className="shrink-0" size={18} />
          <span className="min-w-0 truncate">{number}. {cabinet.name}</span>
        </button>
        <div className="flex gap-2">
          <button className="btn h-11 border border-paper/40 px-4 text-sm" onClick={discard} type="button"><X aria-hidden="true" size={16} /> Odrzuć</button>
          <button className="btn h-11 bg-paper px-5 text-sm text-ink" onClick={onDone} type="button"><CheckIcon aria-hidden="true" size={16} /> Zatwierdź</button>
        </div>
      </div>
      <Ribbon
        lead={
          <>
            <Tool disabled={!canUndo} icon={Undo2} label="Cofnij" onClick={undo} title="Ctrl + Z" />
            <Tool disabled={!canRedo} icon={Redo2} label="Ponów" onClick={redo} title="Ctrl + Y" />
            <Divider />
          </>
        }
        onChange={setTab}
        tabs={TABS}
        value={tab}
      >
        {tab === 'add' && (
          <>
            {INSERTS.map((item, index) => (
              <span className="flex shrink-0" key={item.key}>
                {(index === 4 || index === 9) && <Divider />}
                <Tool disabled={!box} icon={item.icon} label={item.label} onClick={() => start(item)} pressed={insert?.key === item.key} title={item.hint} />
              </span>
            ))}
            <Divider />
            <Tool disabled={!box} icon={Square} label="Formatka" onClick={() => put({ kind: 'board', x: 'bok_lewy.X + bok_lewy.grubość', y: 'wysokość/2', length: 'szerokość - 2*bok_lewy.grubość', width: 'głębokość - 20', z: '0' })} title="Dowolna płyta opisana formułami" />
            <Tool disabled={!box} icon={LayoutPanelTop} label="Blenda" onClick={() => put({ kind: 'board', name: 'Blenda', plane: 'front', material: 'front', x: 'bok_lewy.X + bok_lewy.grubość', y: 'wysokość - 100 - plyta', length: '100', width: 'szerokość - 2*bok_lewy.grubość', z: '0', edged: ['left', 'right', 'top', 'bottom'], joined: false })} title="Pas w płaszczyźnie frontu korpusu" />
          </>
        )}
        {tab === 'edit' && (
          <>
            <Tool disabled={!addition || addition.kind === 'rail'} icon={Copy} label="Powiel" onClick={duplicate} title="Dodaje kolejną sztukę i rozkłada je po równo" />
            <Tool disabled={!addition && selected.length === 0} icon={addition ? Trash2 : EyeOff} label={addition || selected.length === 0 ? 'Usuń' : 'Wyłącz'} onClick={remove} title="Delete" />
            <Tool disabled={!addition || addition.count < 2 || !addition.gaps} icon={AlignVerticalSpaceAround} label="Po równo" onClick={() => addition && changeAddition(addition.id, { gaps: '' })} />
            <Divider />
            <Tool disabled={cabinet.sections.length === 0 || !box} icon={PencilRuler} label="Rozłóż szablon" onClick={() => onChange(free())} title="Zamienia podział z szablonu na osobne elementy" />
          </>
        )}
        {tab === 'view' && (
          <>
            {VIEWS.map((item) => <Tool icon={item.value === 'P' ? Box : Square} key={item.value} label={item.label} onClick={() => setView(item.value)} pressed={view === item.value} title={`Klawisz ${item.value}`} />)}
            <Tool icon={ZoomIn} label="Cały mebel" onClick={() => setReset(reset + 1)} />
            <Divider />
            <Tool icon={ScanLine} label="Szkielet" onClick={() => setLook(look === 'xray' ? 'solid' : 'xray')} pressed={look === 'xray'} />
            <Tool icon={Square} label="Okleina" onClick={() => setLook(look === 'edges' ? 'solid' : 'edges')} pressed={look === 'edges'} />
            <Tool icon={Drill} label="Nawierty" onClick={() => setLook(look === 'drills' ? 'solid' : 'drills')} pressed={look === 'drills'} title="Klawisz W" />
            <Divider />
            <Tool icon={DoorOpen} label="Fronty" onClick={() => setFronts(!fronts)} pressed={fronts} />
            <Tool icon={PencilRuler} label="Wymiary" onClick={() => setSizes(!sizes)} pressed={sizes} />
            <Tool icon={Box} label="Kontury" onClick={() => setOutline(!outline)} pressed={outline} />
          </>
        )}
      </Ribbon>

      <div className="grid lg:h-[max(30rem,calc(100svh-14rem))] lg:grid-rows-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="relative min-h-0 border-line bg-stage max-lg:h-[58svh] max-lg:min-h-80 max-lg:border-b lg:border-r">
          <div aria-label="Widok szafki" className="absolute inset-0 touch-none" role="group">
            <ElementScene aim={aim} built={built} catalog={catalog} fronts={fronts} look={look} onPick={place} onSelect={pick} outline={outline} picking={Boolean(insert)} reset={reset} selected={selected.map(({ key }) => key)} shape={cabinet} sizes={sizes} spaces={spaces} view={view} />
          </div>
          {insert && (
            <p className="absolute inset-x-3 top-3 mx-auto flex w-fit max-w-full items-center gap-3 rounded-full bg-ink py-1 pr-1 pl-4 text-sm text-paper" role="status">
              {insert.hint}
              <button aria-label="Anuluj dodawanie" className="grid size-9 shrink-0 place-items-center" onClick={() => setInsert(null)} type="button"><X aria-hidden="true" size={16} /></button>
            </p>
          )}
          {look === 'edges' && (
            <p className="pointer-events-none absolute bottom-3 left-3 flex gap-4 rounded-lg bg-surface/90 px-3 py-1.5 text-sm">
              {([['do 1 mm', EDGE_COLORS.thin], ['grubsza', EDGE_COLORS.thick]] as const).map(([label, color]) => <span className="flex items-center gap-2" key={label}><span aria-hidden="true" className="size-3 rounded-sm" style={{ background: color }} />{label}</span>)}
            </p>
          )}
        </div>
        <div className="flex min-h-0 min-w-0 flex-col bg-surface">
          <div aria-label="Drzewo elementów" className="border-b border-line-strong lg:h-[42%] lg:shrink-0 lg:overflow-y-auto max-lg:max-h-72 max-lg:overflow-y-auto" ref={tree} role="group">
            {row(cabinet.name, `${cabinet.width} × ${cabinet.height} × ${cabinet.depth}`, !addition && !picked.panel, () => setPicked({ addition: null, panel: null }), [])}
            {core.map((panel) => <div key={panel.key}>{row(panel.name, panel.code || sizeOf(panel), picked.panel === panel.key, () => pick(panel.key), [panel])}</div>)}
            {patterned.length > 0 && <p className="border-b border-line bg-paper px-3 py-1.5 text-xs text-ink-soft">Z szablonu</p>}
            {patterned.map((panel) => <div key={panel.key}>{row(panel.name, sizeOf(panel), picked.panel === panel.key, () => pick(panel.key), [panel])}</div>)}
            {cabinet.additions.length > 0 && <p className="border-b border-line bg-paper px-3 py-1.5 text-xs text-ink-soft">Dodane elementy</p>}
            {cabinet.additions.map((item) => {
              const own = everything.filter((panel) => panel.addition === item.id)
              const open = picked.addition === item.id
              return (
                <div key={item.id}>
                  {row(`${additionName(item)}${item.count > 1 ? ` × ${item.count}` : ''}`, item.code, open && !picked.panel, () => setPicked({ addition: item.id, panel: null }), own, { fault: Boolean(built.faults[item.id]) })}
                  {open && own.length > 1 && own.map((panel) => <div key={panel.key}>{row(panel.name, panel.code || sizeOf(panel), picked.panel === panel.key, () => pick(panel.key), [panel], { child: true })}</div>)}
                </div>
              )
            })}
          </div>
          <div aria-label="Właściwości" className="min-h-0 flex-1 p-4 lg:overflow-y-auto" role="group">
            {addition || selected.length > 0 ? (
              <>
                <ElementPanel
                  addition={addition}
                  built={built}
                  cabinet={cabinet}
                  catalog={catalog}
                  design={design}
                  onAddition={(data) => addition && changeAddition(addition.id, data)}
                  onEdit={edit}
                  onExplode={() => (onChange(free()), setPicked({ addition: null, panel: null }))}
                  onRename={(code) => {
                    const next = renameCode(cabinet, addition!.id, code)
                    if (typeof next === 'string') toast.error(next)
                    else onChange(next)
                  }}
                  panels={selected}
                />
                {addition && (
                  <button className="btn mt-4 h-11 border border-line-strong px-4 text-sm" onClick={remove} type="button"><Trash2 aria-hidden="true" size={16} strokeWidth={1.75} /> Usuń element</button>
                )}
              </>
            ) : (
              <ShellPanel cabinet={cabinet} catalog={catalog} onChange={patch} onExplode={() => onChange(free())} />
            )}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-line px-3 py-2 text-sm">
        <p className="tabular">{built.panels.length} {plural(built.panels.length, 'formatka', 'formatki', 'formatek')} · {spaces.length} {plural(spaces.length, 'przestrzeń', 'przestrzenie', 'przestrzeni')}{built.hidden.length > 0 && ` · ${built.hidden.length} poza rozpiską`}</p>
        <p className="text-ink-soft max-lg:hidden">P, N, B, T widoki · W nawierty · Delete usuwa · Esc odznacza</p>
      </div>
      {built.issues.length > 0 && (
        <ul aria-label="Uwagi do szafki" className="grid gap-1 border-t border-line bg-notice px-4 py-3 text-[0.9375rem]">
          {built.issues.slice(0, 8).map((issue) => <li key={issue}>{issue}</li>)}
        </ul>
      )}
    </section>
  )
}
