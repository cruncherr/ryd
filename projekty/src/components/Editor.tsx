import {
  ArrowDown, ArrowDownToLine, ArrowLeftToLine, ArrowRightToLine, ArrowUp, ArrowUpToLine, Box, BoxSelect, ClipboardCopy, ClipboardPaste, Copy, DoorOpen, Eye, EyeOff, Grid2x2, Library as LibraryIcon, PencilRuler, Redo2, Replace, RotateCcw, RotateCw,
  ScanLine, Sparkles, Square, SquareDashed, SquareStack, Trash2, Undo2, X,
} from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { deleteCabinet, saveCabinet } from '@/lib/actions'
import { briefSchema, type Brief } from '@/lib/brief'
import { cn } from '@/lib/cn'
import { buildReport } from '@/lib/cutlist'
import { template } from '@/lib/library'
import { formatPLN } from '@/lib/money'
import { buildQuote, nestAll } from '@/lib/quote'
import { freeOffset, pushed, snap, wallLength } from '@/lib/room'
import type { SavedCabinet } from '@/lib/store'
import { plural } from '@/lib/text'
import { cabinetShape, WALLS, type Cabinet, type CabinetShape, type Catalog, type Design, type Hinge, type Pricing, type Wall } from '@/lib/types'
import { Button, Spinner } from '@/ui/Button'
import dynamic from '@/ui/later'

import { Boards, CabinetPanel, Select } from './CabinetPanel'
import { ElementEditor } from './ElementEditor'
import { Elevation } from './Elevation'
import { Library } from './Library'
import { Planner } from './Planner'
import type { Look } from './look'
import { NumberField } from './NumberField'
import { Plan } from './Plan'
import { Divider, Ribbon, Tool } from './Ribbon'
import { MaterialsPanel, RoomPanel } from './RoomPanel'
import { useDesign } from './useDesign'
import { useWide } from './useWide'

const Scene = dynamic(() => import('./Scene'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center">
      <Spinner className="size-6" />
    </div>
  ),
})

const PANELS = [
  { value: 'cabinets', label: 'Elementy' },
  { value: 'library', label: 'Biblioteka' },
  { value: 'room', label: 'Pomieszczenie' },
  { value: 'materials', label: 'Materiały' },
] as const
const TABS = [
  { value: 'edit', label: 'Edytuj' },
  { value: 'view', label: 'Widoki' },
  { value: 'insert', label: 'Wstaw' },
  { value: 'pick', label: 'Wybierz' },
] as const
type View = '3d' | 'plan' | 'four' | Wall

const LIMIT = 150
/** Pojedyncze drzwi na zawiasach z boku: tylko w nich można zmienić stronę otwierania. */
const swings = (part: { kind: string; count: number; hinge: Hinge }) => part.kind === 'doors' && part.count === 1 && (part.hinge === 'left' || part.hinge === 'right')

type Props = { id: number; design: Design; revision: number; catalog: Catalog; pricing: Pricing; library: SavedCabinet[] }

export function Editor({ id, design: initial, revision, catalog, pricing, library }: Props) {
  const { design, preview, commit, undo, redo, canUndo, canRedo, state, save } = useDesign(id, initial, revision)
  const [selected, setSelected] = useState<string[]>([])
  const [panel, setPanel] = useState<(typeof PANELS)[number]['value']>(initial.cabinets.length > 0 ? 'cabinets' : 'library')
  const [planning, setPlanning] = useState(false)
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('edit')
  const [view, setView] = useState<View>('3d')
  const [wall, setWall] = useState<Wall>('A')
  const [look, setLook] = useState<Look>('solid')
  const [outline, setOutline] = useState(true)
  const [fronts, setFronts] = useState(true)
  const [off, setOff] = useState<{ low: boolean; high: boolean; ids: string[] }>({ low: false, high: false, ids: [] })
  const [reset, setReset] = useState(0)
  const [own, setOwn] = useState(library)
  const [shelf, setShelf] = useState(true)
  const [replacing, setReplacing] = useState<string | null>(null)
  const [sizes, setSizes] = useState<Pick<Cabinet, 'width' | 'height' | 'depth'> | null>(null)
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  const [opened, setOpened] = useState<{ id: string; before: Cabinet } | null>(null)
  const before = useRef<Design | null>(null)
  const wide = useWide()

  const calm = useDeferredValue(design)
  const { report, quote, sheets } = useMemo(() => {
    const next = buildReport(calm, catalog)
    const nestings = nestAll(next, catalog)
    return { report: next, quote: buildQuote(next, nestings, calm, catalog, pricing), sheets: nestings.reduce((total, item) => total + item.sheets.length, 0) }
  }, [calm, catalog, pricing])

  const { cabinets } = design
  const chosen = cabinets.filter((item) => selected.includes(item.id))
  const cabinet = chosen.length === 1 ? chosen[0]! : null
  const change = (data: Partial<Design>) => commit({ ...design, ...data })
  const patch = (ids: string[], data: (item: Cabinet) => Partial<Cabinet>) => change({ cabinets: cabinets.map((item) => (ids.includes(item.id) ? { ...item, ...data(item) } : item)) })
  const hidden = (item: Cabinet) => off.ids.includes(item.id) || (off.low && (item.kind === 'base' || item.kind === 'front')) || (off.high && item.kind === 'wall')
  const select = (next: string | null, more = false) => {
    setMenu(null)
    setSelected((list) => (next === null ? [] : more ? (list.includes(next) ? list.filter((item) => item !== next) : [...list, next]) : list.length > 1 && list.includes(next) ? list : [next]))
    if (next) setPanel('cabinets')
  }
  const open = (target: string) => {
    const item = cabinets.find((entry) => entry.id === target)
    if (!item) return
    setMenu(null)
    setSelected([target])
    setOpened({ id: target, before: item })
  }
  const add = (shape: CabinetShape, from?: Cabinet) => {
    if (cabinets.length >= LIMIT) return void toast.error(`Projekt może mieć najwyżej ${LIMIT} szafek.`)
    // Blenda staje w linii frontów, a nie przy ścianie.
    const gap = from ? from.gap : shape.kind === 'panel' && shape.width > shape.depth ? 510 : 0
    const placed = { ...shape, wall: from?.wall ?? wall, gap }
    const next: Cabinet = { ...placed, id: crypto.randomUUID(), offset: freeOffset(design, placed) }
    change({ cabinets: [...cabinets, next] })
    setSelected([next.id])
    return next
  }
  const insert = (shape: CabinetShape) => {
    const target = cabinets.find((item) => item.id === replacing)
    if (!target) {
      if (add(shape)) toast(`Wstawiono: ${shape.name}.`)
      return
    }
    const { width, height, depth, elevation } = target
    patch([target.id], () => ({ ...shape, ...(shape.kind === 'panel' ? {} : { width, height, depth }), elevation }))
    setReplacing(null)
    setPanel('cabinets')
  }
  const duplicate = () => {
    if (cabinets.length + chosen.length > LIMIT) return void toast.error(`Projekt może mieć najwyżej ${LIMIT} szafek.`)
    let next = design
    const ids: string[] = []
    for (const item of chosen) {
      const copy: Cabinet = { ...item, id: crypto.randomUUID(), offset: freeOffset(next, item) }
      ids.push(copy.id)
      next = { ...next, cabinets: [...next.cabinets, copy] }
    }
    commit(next)
    setSelected(ids)
  }
  const move = (target: string, offset: number, done: boolean, free: boolean) => {
    const start = (before.current ??= design)
    const lead = start.cabinets.find((item) => item.id === target)
    if (!lead) return
    // Kilka zaznaczonych szafek jedzie razem, zachowując odstępy, więc bez przyciągania.
    const group = selected.length > 1 && selected.includes(target) ? start.cabinets.filter((item) => selected.includes(item.id) && item.wall === lead.wall) : [lead]
    const length = wallLength(design.room, lead.wall)
    const low = -Math.min(...group.map((item) => item.offset))
    const high = Math.max(low, length - Math.max(...group.map((item) => item.offset + item.width)))
    const shift = group.length > 1 ? Math.round(Math.min(high, Math.max(low, offset - lead.offset))) : snap(start, lead, offset, free) - lead.offset
    const ids = new Set(group.map((item) => item.id))
    const next = { ...start, cabinets: start.cabinets.map((item) => (ids.has(item.id) ? { ...item, offset: item.offset + shift } : item)) }
    if (!done) return preview(next)
    before.current = null
    commit(next, start)
  }
  const remove = () => {
    if (chosen.length === 0) return
    change({ cabinets: cabinets.filter((item) => !selected.includes(item.id)) })
    setSelected([])
    toast(`Usunięto: ${chosen.length === 1 ? chosen[0]!.name : `${chosen.length} ${plural(chosen.length, 'szafka', 'szafki', 'szafek')}`}. Możesz to cofnąć.`)
  }
  const rotate = () => {
    // Obrót o 90° to przejście na następną ścianę.
    if (!cabinet) return
    const target = WALLS[(WALLS.indexOf(cabinet.wall) + 1) % 4]!
    const rest = { ...design, cabinets: cabinets.filter((item) => item.id !== cabinet.id) }
    patch([cabinet.id], (item) => ({ wall: target, offset: freeOffset(rest, { ...item, wall: target }) }))
  }
  const reorder = (index: number, by: number) => {
    const next = [...cabinets]
    const [item] = next.splice(index, 1)
    next.splice(index + by, 0, item!)
    change({ cabinets: next })
  }
  const keep = async (item: Cabinet) => {
    const result = await saveCabinet(cabinetShape.parse(item))
    if (!result.ok) return void toast.error(result.message)
    setOwn((list) => [...list, result.cabinet])
    toast(`„${result.cabinet.name}” jest teraz w bibliotece, w grupie Własne.`)
  }
  const forget = async (target: number) => {
    const result = await deleteCabinet(target)
    if (result.ok) setOwn((list) => list.filter((entry) => entry.id !== target))
    else toast.error(result.message)
  }
  const show = (next: View) => {
    setView(next)
    if (next !== '3d' && next !== 'plan' && next !== 'four') setWall(next)
  }
  const replace = (target: string) => {
    setMenu(null)
    setSelected([target])
    setReplacing(target)
    if (wide) setShelf(true)
    else setPanel('library')
  }
  const empty = (key: string, name: string) => add({ ...template(key)!.shape, name, sections: [], top: 'panel' })
  const all = (test: (item: Cabinet) => boolean) => setSelected(cabinets.filter(test).map((item) => item.id))

  const editing = opened && cabinets.find((item) => item.id === opened.id)
  const list = useRef<HTMLOListElement>(null)
  const last = selected.at(-1)
  useEffect(() => {
    // Szafka wybrana w widoku ma być widoczna na liście, bez przewijania strony.
    const line = [...(list.current?.children ?? [])].find((item) => (item as HTMLElement).dataset.id === last)
    if (!list.current || !line) return
    const [outer, inner] = [list.current.getBoundingClientRect(), line.getBoundingClientRect()]
    if (inner.top < outer.top || inner.bottom > outer.bottom) list.current.scrollTop += inner.top - outer.top - outer.height / 3
  }, [last, panel])
  const keys = useRef<(event: KeyboardEvent) => void>(() => undefined)
  useEffect(() => {
    keys.current = (event) => {
      const target = event.target as HTMLElement
      if (editing || planning || target.closest?.('input, textarea, select')) return
      const key = event.key.toLowerCase()
      const run = (action: () => void) => {
        event.preventDefault()
        action()
      }
      if (event.ctrlKey || event.metaKey) {
        if (key === 'z') run(event.shiftKey ? redo : undo)
        else if (key === 'y') run(redo)
        else if (key === 'a') run(() => all(() => true))
        else if (key === 'd') run(duplicate)
        else if (key === 'delete') run(remove)
        return
      }
      if (event.altKey) return
      if (key === 'delete') run(remove)
      else if (key === 'escape') (setMenu(null), setReplacing(null), setSelected([]))
      // Spacja i Enter na przycisku mają działać jak zwykle.
      else if (!target.closest?.('button, a, summary, [role=button]')) {
        if (key === ' ' && cabinet) run(rotate)
        else if (key === 'enter' && cabinet) run(() => open(cabinet.id))
      }
    }
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => keys.current(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  const alarm = state.kind === 'error' && (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-field)] bg-notice px-4 py-3" role="alert">
      <p className="min-w-0 flex-1">{state.message}</p>
      <Button onClick={() => void save()} size="sm" variant="secondary">Zapisz ponownie</Button>
    </div>
  )
  if (planning) {
    const glass = design.openings.find(({ kind, wall: side }) => kind === 'window' && side !== 'C')
    const known: Partial<Brief> = design.kitchen ?? {
      lengthA: Math.min(9000, Math.max(1200, design.room.width)),
      lengthLeft: Math.min(9000, Math.max(1000, design.room.depth)),
      lengthRight: Math.min(9000, Math.max(1000, design.room.depth)),
      roomDepth: design.room.depth >= 1800 && design.room.depth <= 12000 ? design.room.depth : null,
      window: glass ? briefSchema.shape.window.catch(null).parse({ wall: glass.wall === 'A' ? 'A' : glass.wall === 'B' ? 'prawa' : 'lewa', from: glass.wall === 'D' ? design.room.depth - glass.offset - glass.width : glass.offset, width: glass.width, sill: glass.elevation, height: glass.height }) : null,
    }
    return (
      <div data-wide="">
        {alarm}
        <h2 className="display-4 mb-5">Kreator kuchni</h2>
        <Planner
          acceptLabel="Wstaw do projektu"
          catalog={catalog}
          initial={known}
          onAccept={(next) => {
            change({ room: next.room, openings: next.openings, cabinets: next.cabinets, materials: next.materials, handles: next.handles, kitchen: next.kitchen })
            setSelected([])
            setPlanning(false)
            toast('Kuchnia jest w projekcie. Każdą szafkę możesz teraz zmienić.')
          }}
          onCancel={() => setPlanning(false)}
          {...(cabinets.length > 0 && { warning: 'Zastąpi obecne szafki, okna i wymiary pomieszczenia. Przycisk Cofnij przywróci poprzedni projekt.' })}
        />
      </div>
    )
  }
  if (opened && editing) {
    return (
      <div data-wide="">
        {alarm}
        <ElementEditor
          cabinet={editing}
          canRedo={canRedo}
          canUndo={canUndo && editing !== opened.before}
          catalog={catalog}
          changed={editing !== opened.before}
          design={design}
          number={cabinets.indexOf(editing) + 1}
          onChange={(next) => change({ cabinets: cabinets.map((item) => (item.id === next.id ? next : item)) })}
          onDiscard={() => {
            if (editing !== opened.before) change({ cabinets: cabinets.map((item) => (item.id === opened.id ? opened.before : item)) })
            setOpened(null)
          }}
          onDone={() => setOpened(null)}
          redo={redo}
          undo={undo}
        />
      </div>
    )
  }

  const solid = <Scene catalog={catalog} design={design} fronts={fronts} hidden={hidden} look={look} onMenu={(target, x, y) => (select(target), setMenu({ id: target, x, y }))} onMove={move} onOpen={open} onSelect={select} outline={outline} reset={reset} selected={selected} />
  const plan = <Plan catalog={catalog} design={design} hidden={hidden} onMove={move} onOpen={open} onSelect={select} selected={selected} />
  const side = (value: Wall) => <Elevation catalog={catalog} design={design} hidden={hidden} onOpen={open} onSelect={select} selected={selected} wall={value} />
  const pane = (label: string, target: View, content: ReactNode, touch = false) => (
    <div className="relative min-h-0 overflow-hidden bg-surface">
      <div className={cn('absolute inset-0', touch ? 'touch-none' : 'grid place-items-center overflow-auto p-2 [&>svg]:max-h-full')}>{content}</div>
      <button className="absolute top-2 left-2 min-h-8 rounded-md bg-ink/85 px-2.5 text-xs font-medium text-paper" onClick={() => show(target)} title="Powiększ ten widok" type="button">{label}</button>
    </div>
  )
  const libraryPanel = (
    <Library catalog={catalog} materials={design.materials} onCancelReplace={() => setReplacing(null)} onDelete={(target) => void forget(target)} onInsert={insert} onWall={(value) => { setWall(value); if (WALLS.includes(view as Wall)) setView(value) }} own={own} replacing={cabinets.find((item) => item.id === replacing)?.name ?? null} wall={wall} />
  )
  const libraryAside = wide && shelf
  const panels = PANELS.filter(({ value }) => value !== 'library' || !wide)
  const current = panels.some(({ value }) => value === panel) ? panel : 'cabinets'
  const target = menu && cabinets.find((item) => item.id === menu.id)

  return (
    <div data-wide="">
      {alarm}
      <section aria-label="Edytor projektu" className="overflow-hidden rounded-[var(--radius-panel)] border border-line-strong bg-paper">
        <Ribbon
          aside={<p aria-live="polite" className="shrink-0 text-sm text-ink-soft">{state.kind === 'saving' ? 'Zapisuję…' : state.kind === 'saved' ? 'Zapisano' : ''}</p>}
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
          {tab === 'edit' && (
            <>
              <Tool disabled={!cabinet} icon={PencilRuler} label="Edytuj szafkę" onClick={() => cabinet && open(cabinet.id)} title="Dwuklik na szafce albo Enter" />
              <Tool disabled={chosen.length === 0} icon={Copy} label="Powiel" onClick={duplicate} title="Ctrl + D" />
              <Tool disabled={!cabinet} icon={Replace} label="Zastąp" onClick={() => cabinet && replace(cabinet.id)} title="Wstawia inny mebel w tym samym miejscu i wymiarach" />
              <Tool disabled={chosen.length === 0} icon={Trash2} label="Usuń" onClick={remove} title="Delete" />
              <Divider />
              <Tool disabled={!cabinet} icon={RotateCw} label="Obróć 90°" onClick={rotate} title="Spacja: szafka przechodzi na następną ścianę" />
              {([['left', 'W lewo', ArrowLeftToLine], ['right', 'W prawo', ArrowRightToLine], ['down', 'W dół', ArrowDownToLine], ['up', 'W górę', ArrowUpToLine]] as const).map(([way, label, icon]) => (
                <Tool disabled={!cabinet} icon={icon} key={way} label={label} onClick={() => cabinet && patch([cabinet.id], (item) => pushed(design, item, way))} title="Dosuwa do pierwszej przeszkody" />
              ))}
              <Divider />
              <Tool disabled={!cabinet} icon={ClipboardCopy} label="Kopiuj wymiary" onClick={() => cabinet && (setSizes({ width: cabinet.width, height: cabinet.height, depth: cabinet.depth }), toast('Skopiowano wymiary.'))} />
              <Tool disabled={!sizes || chosen.length === 0} icon={ClipboardPaste} label="Wklej wymiary" onClick={() => sizes && patch(selected, () => sizes)} />
            </>
          )}
          {tab === 'view' && (
            <>
              <Tool icon={ScanLine} label="Szkielet" onClick={() => setLook(look === 'xray' ? 'solid' : 'xray')} pressed={look === 'xray'} />
              <Tool icon={Square} label="Okleina" onClick={() => setLook(look === 'edges' ? 'solid' : 'edges')} pressed={look === 'edges'} title="Zielona do 1 mm, czerwona grubsza" />
              <Tool icon={Box} label="Kontury" onClick={() => setOutline(!outline)} pressed={outline} />
              <Tool icon={RotateCcw} label="Początek" onClick={() => setReset(reset + 1)} title="Ustawia kamerę od nowa" />
              <Divider />
              <Tool icon={EyeOff} label="Ukryj zaznaczone" disabled={chosen.length === 0} onClick={() => (setOff({ ...off, ids: [...off.ids, ...selected] }), setSelected([]))} />
              <Tool icon={SquareStack} label="Tylko zaznaczone" disabled={chosen.length === 0} onClick={() => setOff({ low: false, high: false, ids: cabinets.filter((item) => !selected.includes(item.id)).map((item) => item.id) })} />
              <Tool icon={Eye} label="Pokaż wszystko" disabled={!off.low && !off.high && off.ids.length === 0} onClick={() => setOff({ low: false, high: false, ids: [] })} />
            </>
          )}
          {tab === 'insert' && (
            <>
              <Tool icon={Sparkles} label="Kreator kuchni" onClick={() => setPlanning(true)} title="Układa całą kuchnię z wymiarów i opisu" />
              <Tool icon={LibraryIcon} label="Biblioteka" onClick={() => (wide ? setShelf(!shelf) : setPanel('library'))} pressed={wide ? shelf : current === 'library'} />
              <Divider />
              <Tool icon={SquareDashed} label="Pusta dolna" onClick={() => empty('dolna-1d', 'Szafka dolna')} title="Sam korpus: wnętrze układasz w edytorze szafki" />
              <Tool icon={SquareDashed} label="Pusta górna" onClick={() => empty('gorna-1d', 'Szafka górna')} />
              <Tool icon={SquareDashed} label="Pusta wysoka" onClick={() => empty('slupek-polki', 'Słupek')} />
              <Divider />
              {([['bok-ozdobny', 'Bok ozdobny'], ['blenda', 'Blenda'], ['polka', 'Półka ścienna'], ['listwa', 'Listwa']] as const).map(([key, label]) => <Tool icon={Square} key={key} label={label} onClick={() => add(template(key)!.shape)} />)}
            </>
          )}
          {tab === 'pick' && (
            <>
              <Tool icon={BoxSelect} label="Wszystko" onClick={() => all(() => true)} title="Ctrl + A" />
              <Tool icon={BoxSelect} label="Dolne" onClick={() => all((item) => item.kind === 'base')} />
              <Tool icon={BoxSelect} label="Górne" onClick={() => all((item) => item.kind === 'wall')} />
              <Tool icon={BoxSelect} label="Wysokie" onClick={() => all((item) => item.kind === 'tall')} />
              <Tool icon={BoxSelect} label="Formatki" onClick={() => all((item) => item.kind === 'panel')} />
              <Tool icon={SquareStack} label="Odwróć" onClick={() => all((item) => !selected.includes(item.id))} />
              <Tool icon={X} label="Nic" onClick={() => setSelected([])} />
            </>
          )}
        </Ribbon>

        <div className={cn('grid lg:h-[max(32rem,calc(100svh-15rem))] lg:grid-rows-[minmax(0,1fr)]', libraryAside ? 'lg:grid-cols-[17rem_minmax(0,1fr)_22rem]' : 'lg:grid-cols-[minmax(0,1fr)_22rem]')}>
          {libraryAside && <aside aria-label="Biblioteka" className="min-h-0 border-r border-line bg-surface">{libraryPanel}</aside>}
          <div className="flex min-h-0 min-w-0 flex-col max-lg:h-[58svh] max-lg:min-h-96 max-lg:border-b max-lg:border-line lg:border-r lg:border-line">
            <div className="min-h-0 flex-1 bg-stage" onContextMenu={(event) => event.preventDefault()}>
              {view === '3d' && <div aria-label="Wizualizacja 3D projektu" className="h-full touch-none" role="group">{solid}</div>}
              {view === 'plan' && <div className="h-full touch-none p-2 sm:p-4">{plan}</div>}
              {view !== '3d' && view !== 'plan' && view !== 'four' && <div className="grid h-full place-items-center overflow-auto p-2 sm:p-4 [&>svg]:max-h-full">{side(view)}</div>}
              {view === 'four' && (
                <div className="grid h-full grid-cols-2 grid-rows-2 gap-px bg-line-strong">
                  {pane('Z góry', 'plan', plan, true)}
                  {pane(`Ściana ${wall}`, wall, side(wall))}
                  {pane(`Ściana ${WALLS[(WALLS.indexOf(wall) + 1) % 4]}`, WALLS[(WALLS.indexOf(wall) + 1) % 4]!, side(WALLS[(WALLS.indexOf(wall) + 1) % 4]!))}
                  {pane('3D', '3d', solid, true)}
                </div>
              )}
            </div>
            <div className="scroll-row !my-0 flex shrink-0 items-center gap-1 border-t border-line bg-surface px-2 py-1">
              <div aria-label="Widok" className="flex shrink-0" role="group">
                {([['3d', '3D', 'Widok 3D'], ['plan', 'Z góry', 'Rzut z góry'], ...WALLS.map((value) => [value, value, `Widok ściany ${value}`] as const)] as const).map(([value, label, name]) => (
                  <button aria-label={name} aria-pressed={view === value} className={cn('h-10 min-w-10 rounded-lg px-3 text-sm font-medium', view === value ? 'bg-ink text-paper' : 'hover:bg-ink/6')} key={value} onClick={() => show(value)} type="button">{label}</button>
                ))}
                <button aria-label="Cztery okna" aria-pressed={view === 'four'} className={cn('grid h-10 w-10 place-items-center rounded-lg', view === 'four' ? 'bg-ink text-paper' : 'hover:bg-ink/6')} onClick={() => show('four')} title="Cztery okna" type="button"><Grid2x2 aria-hidden="true" size={17} /></button>
              </div>
              <Divider />
              {([['Fronty', fronts, () => setFronts(!fronts)], ['Dolne', !off.low, () => setOff({ ...off, low: !off.low })], ['Górne', !off.high, () => setOff({ ...off, high: !off.high })]] as const).map(([label, visible, toggle]) => (
                <button aria-label={`${visible ? 'Ukryj' : 'Pokaż'}: ${label.toLowerCase()}`} aria-pressed={!visible} className={cn('flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium', visible ? 'hover:bg-ink/6' : 'bg-notice')} key={label} onClick={toggle} type="button">
                  {label === 'Fronty' ? <DoorOpen aria-hidden="true" size={16} strokeWidth={1.7} /> : visible ? <Eye aria-hidden="true" size={16} strokeWidth={1.7} /> : <EyeOff aria-hidden="true" size={16} strokeWidth={1.7} />}
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-h-0 min-w-0 flex-col bg-surface">
            <div aria-label="Ustawienia" className="scroll-row !my-0 flex shrink-0 gap-4 border-b border-line px-4" role="group">
              {panels.map(({ value, label }) => (
                <button aria-pressed={current === value} className={cn('min-h-11 shrink-0 border-b-2 text-[0.9375rem] font-medium', current === value ? 'border-ink' : 'border-transparent text-ink-soft')} key={value} onClick={() => setPanel(value)} type="button">
                  {label}
                </button>
              ))}
            </div>
            {current === 'library' && <div className="min-h-0 flex-1">{libraryPanel}</div>}
            {current === 'room' && <div className="min-h-0 flex-1 overflow-y-auto p-4"><RoomPanel design={design} onChange={change} /></div>}
            {current === 'materials' && <div className="min-h-0 flex-1 overflow-y-auto p-4"><MaterialsPanel catalog={catalog} design={design} onChange={change} /></div>}
            {current === 'cabinets' && (
              <>
                {cabinets.length === 0 && <p className="p-4 text-[0.9375rem] text-ink-soft">Projekt jest pusty. Wstaw pierwszą szafkę z biblioteki{wide ? ' po lewej' : ''} albo pusty korpus z zakładki Wstaw. Całą kuchnię ułoży <button className="underline underline-offset-4" onClick={() => setPlanning(true)} type="button">kreator kuchni</button>.</p>}
                <ol aria-label="Elementy projektu" className={cn('overflow-y-auto', chosen.length > 0 ? 'max-h-64 shrink-0 border-b border-line-strong lg:max-h-[38%]' : 'min-h-0 flex-1 max-lg:max-h-96')} ref={list}>
                  {cabinets.map((item, index) => {
                    const active = selected.includes(item.id)
                    const gone = hidden(item)
                    return (
                      <li className={cn('flex items-center border-b border-line', active ? 'bg-ink/8' : 'hover:bg-ink/4')} data-id={item.id} key={item.id}>
                        <button aria-pressed={active} className={cn('flex min-h-11 min-w-0 flex-1 items-center gap-2 py-1 pl-4 text-left text-sm', gone && 'text-ink-soft')} onClick={(event) => (setMenu(null), event.shiftKey ? select(item.id, true) : setSelected([item.id]))} onDoubleClick={() => open(item.id)} type="button">
                          <span className="min-w-0 flex-1 truncate">{index + 1}. {item.name}</span>
                          <span className="tabular shrink-0 text-xs text-ink-soft">{item.wall} · {item.width}</span>
                        </button>
                        {active && chosen.length === 1 && (
                          <>
                            <button aria-label={`Wyżej na liście: ${item.name}`} className="grid h-11 w-8 place-items-center disabled:opacity-30" disabled={index === 0} onClick={() => reorder(index, -1)} type="button"><ArrowUp aria-hidden="true" size={15} /></button>
                            <button aria-label={`Niżej na liście: ${item.name}`} className="grid h-11 w-8 place-items-center disabled:opacity-30" disabled={index === cabinets.length - 1} onClick={() => reorder(index, 1)} type="button"><ArrowDown aria-hidden="true" size={15} /></button>
                          </>
                        )}
                        <button aria-label={`${gone ? 'Pokaż' : 'Ukryj'}: ${item.name}`} className="grid h-11 w-11 shrink-0 place-items-center text-ink-soft" onClick={() => setOff({ ...off, ids: off.ids.includes(item.id) ? off.ids.filter((entry) => entry !== item.id) : [...off.ids, item.id] })} title="Ukrywa tylko w widoku, w rozpisce zostaje" type="button">
                          {gone ? <EyeOff aria-hidden="true" size={15} /> : <Eye aria-hidden="true" size={15} />}
                        </button>
                      </li>
                    )
                  })}
                </ol>
                {cabinet && (
                  <div className="min-h-0 flex-1 overflow-y-auto p-4" key={cabinet.id}>
                    <CabinetPanel cabinet={cabinet} catalog={catalog} onChange={(data) => patch([cabinet.id], () => data)} onOpen={() => open(cabinet.id)} onSave={() => void keep(cabinet)} />
                  </div>
                )}
                {chosen.length > 1 && (
                  <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4">
                    <p className="font-medium">Zaznaczone: {chosen.length}</p>
                    <p className="text-sm text-ink-soft">Zmiana obejmie wszystkie. „+20” i „-20” zmieniają każdą szafkę z osobna.</p>
                    <Group chosen={chosen} onChange={(data) => patch(selected, data)} />
                    <Select label="Korpus" onChange={(value) => patch(selected, () => ({ carcass: value || null }))} value={chosen.every((item) => item.carcass === chosen[0]!.carcass) ? (chosen[0]!.carcass ?? '') : ''}>
                      <option value="">Jak w całym projekcie</option>
                      <Boards catalog={catalog} />
                    </Select>
                    <Select label="Front" onChange={(value) => patch(selected, () => ({ front: value || null }))} value={chosen.every((item) => item.front === chosen[0]!.front) ? (chosen[0]!.front ?? '') : ''}>
                      <option value="">Jak w całym projekcie</option>
                      <Boards catalog={catalog} ordered />
                    </Select>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-line px-4 py-2">
          <p className="tabular text-[0.9375rem]">
            {report.copies > 1 && `Kompletów: ${report.copies} · `}{report.boxes} {plural(report.boxes, 'szafka', 'szafki', 'szafek')}{report.cabinets.length > report.boxes && ` + ${report.cabinets.length - report.boxes} el. osobnych`}{report.copies > 1 && ' w jednym'} · {report.parts.reduce((total, part) => total + part.quantity, 0)} formatek{report.copies > 1 && ' łącznie'} · {sheets} {plural(sheets, 'arkusz', 'arkusze', 'arkuszy')}
          </p>
          <p className="tabular font-medium">{quote.missing.length > 0 ? 'Cena: uzupełnij cennik' : `${formatPLN(quote.gross)} brutto`}</p>
        </div>
        {report.warnings.length > 0 && (
          <ul aria-label="Ostrzeżenia" className="grid gap-1 border-t border-line bg-notice px-4 py-3 text-[0.9375rem]">
            {report.warnings.slice(0, 12).map((warning, index) => (
              <li key={index}>
                {warning.cabinetId ? <button className="text-left underline decoration-line-strong underline-offset-4" onClick={() => { setSelected([warning.cabinetId!]); setPanel('cabinets') }} type="button">{warning.message}</button> : warning.message}
              </li>
            ))}
            {report.warnings.length > 12 && <li>i jeszcze {report.warnings.length - 12}</li>}
          </ul>
        )}
      </section>

      {menu && target && (
        <div className="fixed inset-0 z-40" onContextMenu={(event) => (event.preventDefault(), setMenu(null))} onPointerDown={(event) => event.target === event.currentTarget && setMenu(null)}>
          <div aria-label={`Szafka ${target.name}`} className="absolute grid min-w-52 overflow-hidden rounded-xl border border-line-strong bg-surface py-1 shadow-lg" role="menu" style={{ left: Math.min(menu.x, innerWidth - 230), top: Math.min(menu.y, innerHeight - 290) }}>
            {([
              ['Edytuj szafkę', () => open(target.id)],
              ['Zastąp innym meblem', () => replace(target.id)],
              ...(target.sections.some((item) => swings(item)) || target.additions.some((item) => swings(item))
                ? [['Zmień stronę otwierania', () => patch([target.id], (item) => ({
                    sections: item.sections.map((part) => (swings(part) ? { ...part, hinge: part.hinge === 'left' ? 'right' as const : 'left' as const } : part)),
                    additions: item.additions.map((part) => (swings(part) ? { ...part, hinge: part.hinge === 'left' ? 'right' as const : 'left' as const } : part)),
                  }))] as const]
                : []),
              ['Powiel', duplicate],
              ['Zapisz do biblioteki', () => void keep(target)],
              ['Usuń', remove],
            ] as ReadonlyArray<readonly [string, () => void]>).map(([label, action]) => (
              <button className="min-h-10 px-4 text-left text-sm hover:bg-ink/6" key={label} onClick={() => (setMenu(null), action())} role="menuitem" type="button">{label}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** Wspólne wymiary zaznaczonych szafek; różne wartości pokazują się jako puste. */
function Group({ chosen, onChange }: { chosen: Cabinet[]; onChange: (data: (item: Cabinet) => Partial<Cabinet>) => void }) {
  const field = (label: string, key: 'width' | 'height' | 'depth' | 'elevation', min: number, max: number) => {
    const [first] = chosen
    const same = chosen.every((item) => item[key] === first![key])
    return <NumberField each={(change) => onChange((item) => ({ [key]: Math.min(max, Math.max(min, Math.round(change(item[key])))) }))} empty label={label} max={max} min={min} onChange={(value) => value !== null && onChange(() => ({ [key]: value }))} placeholder="różne" value={same ? first![key] : null} />
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      {field('Szerokość', 'width', 10, 4000)}
      {field('Wysokość', 'height', 10, 3000)}
      {field('Głębokość', 'depth', 10, 1200)}
      {field('Od podłogi', 'elevation', 0, 3000)}
    </div>
  )
}
