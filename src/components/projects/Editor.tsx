'use client'

import { Eye, EyeOff, Redo2, RotateCcw, Trash2, Undo2 } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { Button, Spinner } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { formatPLN } from '@/lib/money'
import { plural } from '@/lib/production/format'
import { deleteCabinet, saveCabinet } from '@/lib/projects/actions'
import { buildReport } from '@/lib/projects/cutlist'
import { LIBRARY } from '@/lib/projects/library'
import { buildQuote, nestAll } from '@/lib/projects/quote'
import { freeOffset, wallLength } from '@/lib/projects/room'
import type { SavedCabinet } from '@/lib/projects/store'
import { cabinetShape, WALL_LABELS, WALLS, type Cabinet, type CabinetShape, type Catalog, type Design, type Pricing, type Wall } from '@/lib/projects/types'

import { CabinetPanel, Select } from './CabinetPanel'
import { Elevation } from './Elevation'
import { MaterialsPanel, RoomPanel } from './RoomPanel'
import { useDesign } from './useDesign'

const Scene = dynamic(() => import('./Scene'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center">
      <Spinner className="size-6" />
    </div>
  ),
})

const PANELS = [
  { value: 'cabinets', label: 'Szafki' },
  { value: 'room', label: 'Pomieszczenie' },
  { value: 'materials', label: 'Materiały' },
] as const

const GRID = 10
const SNAP = 35

/** Przesunięcie trzyma się ściany, siatki 10 mm i krawędzi sąsiadów. */
function snap(design: Design, cabinet: Cabinet, wanted: number): number {
  const limit = Math.max(0, wallLength(design.room, cabinet.wall) - cabinet.width)
  const edges = [0, limit]
  for (const other of design.cabinets) if (other.id !== cabinet.id && other.wall === cabinet.wall) edges.push(other.offset + other.width, other.offset - cabinet.width)
  const near = edges.filter((edge) => edge >= 0 && edge <= limit).sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted))[0]
  if (near !== undefined && Math.abs(near - wanted) <= SNAP) return near
  return Math.round(Math.min(limit, Math.max(0, wanted)) / GRID) * GRID
}

type Props = { id: number; design: Design; revision: number; catalog: Catalog; pricing: Pricing; library: SavedCabinet[] }

export function Editor({ id, design: initial, revision, catalog, pricing, library }: Props) {
  const { design, preview, commit, undo, redo, canUndo, canRedo, state, save } = useDesign(id, initial, revision)
  const [selected, setSelected] = useState<string | null>(null)
  const [panel, setPanel] = useState<(typeof PANELS)[number]['value']>('cabinets')
  const [view, setView] = useState<'3d' | Wall>('3d')
  const [wall, setWall] = useState<Wall>('A')
  const [fronts, setFronts] = useState(true)
  const [reset, setReset] = useState(0)
  const [own, setOwn] = useState(library)
  const before = useRef<Design | null>(null)

  const calm = useDeferredValue(design)
  const { report, quote, sheets } = useMemo(() => {
    const next = buildReport(calm, catalog)
    const nestings = nestAll(next, catalog)
    return { report: next, quote: buildQuote(next, nestings, calm, catalog, pricing), sheets: nestings.reduce((total, item) => total + item.sheets.length, 0) }
  }, [calm, catalog, pricing])

  const cabinet = design.cabinets.find((item) => item.id === selected)
  const change = (data: Partial<Design>) => commit({ ...design, ...data })
  const select = (next: string | null) => {
    setSelected(next)
    if (next) setPanel('cabinets')
  }
  const add = (shape: CabinetShape, from?: Cabinet) => {
    if (design.cabinets.length >= 150) return void toast.error('Projekt może mieć najwyżej 150 szafek.')
    const target = from?.wall ?? (view === '3d' ? wall : view)
    // Blenda staje w linii frontów, a nie przy ścianie.
    const gap = from ? from.gap : shape.kind === 'panel' && shape.width > shape.depth ? 510 : 0
    const placed = { ...shape, wall: target, gap }
    const next: Cabinet = { ...placed, id: crypto.randomUUID(), offset: freeOffset(design, placed) }
    commit({ ...design, cabinets: [...design.cabinets, next] })
    select(next.id)
  }
  const update = (data: Partial<Cabinet>) => cabinet && change({ cabinets: design.cabinets.map((item) => (item.id === cabinet.id ? { ...item, ...data } : item)) })
  const move = (target: string, offset: number, done: boolean) => {
    const start = (before.current ??= design)
    const next = { ...design, cabinets: design.cabinets.map((item) => (item.id === target ? { ...item, offset: snap(design, item, offset) } : item)) }
    if (!done) return preview(next)
    before.current = null
    commit(next, start)
  }
  const remove = () => {
    if (!cabinet) return
    change({ cabinets: design.cabinets.filter((item) => item.id !== cabinet.id) })
    setSelected(null)
    toast(`Usunięto: ${cabinet.name}. Możesz to cofnąć strzałką nad projektem.`)
  }
  const keep = async () => {
    if (!cabinet) return
    const result = await saveCabinet(cabinetShape.parse(cabinet))
    if (!result.ok) return void toast.error(result.message)
    setOwn((list) => [...list, result.cabinet])
    toast(`„${result.cabinet.name}” jest teraz w bibliotece, w grupie Własne.`)
  }

  const tool = 'icon-btn bg-paper border border-line disabled:opacity-35'
  const groups = [...new Set(LIBRARY.map(({ group }) => group))]
  return (
    <div
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]"
      data-wide=""
      onKeyDown={(event) => {
        if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z' || (event.target as HTMLElement).matches('input, textarea')) return
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      }}
    >
      <div className="min-w-0 lg:sticky lg:top-4 lg:self-start">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div aria-label="Widok" className="flex rounded-full border border-line-strong p-0.5" role="group">
            {(['3d', ...WALLS] as const).map((value) => (
              <button aria-label={value === '3d' ? 'Widok 3D' : `Widok ściany ${WALL_LABELS[value]}`} aria-pressed={view === value} className={cn('h-10 min-w-10 rounded-full px-3 text-sm font-medium', view === value && 'bg-ink text-paper')} key={value} onClick={() => { setView(value); if (value !== '3d') setWall(value) }} type="button">
                {value === '3d' ? '3D' : value}
              </button>
            ))}
          </div>
          <button aria-label="Cofnij" className={tool} disabled={!canUndo} onClick={undo} title="Cofnij" type="button"><Undo2 aria-hidden="true" size={18} strokeWidth={1.7} /></button>
          <button aria-label="Ponów" className={tool} disabled={!canRedo} onClick={redo} title="Ponów" type="button"><Redo2 aria-hidden="true" size={18} strokeWidth={1.7} /></button>
          {view === '3d' && (
            <>
              <button aria-pressed={!fronts} className="btn h-11 border border-line-strong px-4 text-sm" onClick={() => setFronts(!fronts)} type="button">
                {fronts ? <EyeOff aria-hidden="true" size={17} strokeWidth={1.7} /> : <Eye aria-hidden="true" size={17} strokeWidth={1.7} />}
                {fronts ? 'Ukryj fronty' : 'Pokaż fronty'}
              </button>
              <button aria-label="Ustaw widok od nowa" className={tool} onClick={() => setReset(reset + 1)} title="Ustaw widok od nowa" type="button"><RotateCcw aria-hidden="true" size={17} strokeWidth={1.7} /></button>
            </>
          )}
          <p aria-live="polite" className="ml-auto text-sm text-ink-soft">{state.kind === 'saving' ? 'Zapisuję…' : state.kind === 'saved' ? 'Zapisano' : ''}</p>
        </div>
        {state.kind === 'error' && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-field)] bg-notice px-4 py-3" role="alert">
            <p className="min-w-0 flex-1">{state.message}</p>
            <Button onClick={() => void save()} size="sm" variant="secondary">Zapisz ponownie</Button>
          </div>
        )}
        <div className="relative overflow-hidden rounded-[var(--radius-panel)] border border-line bg-stage">
          {view === '3d' ? (
            <div aria-label="Wizualizacja 3D projektu" className="h-[min(62svh,44rem)] min-h-80 touch-none" role="group">
              <Scene catalog={catalog} design={design} fronts={fronts} onMove={move} onSelect={select} reset={reset} selected={selected} />
            </div>
          ) : (
            <div className="mx-auto max-w-5xl p-2 sm:p-4"><Elevation catalog={catalog} design={design} onSelect={select} selected={selected} wall={view} /></div>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <p className="tabular text-[0.9375rem]">
            {report.copies > 1 && `Kompletów: ${report.copies} · `}{report.boxes} {plural(report.boxes, 'szafka', 'szafki', 'szafek')}{report.cabinets.length > report.boxes && ` + ${report.cabinets.length - report.boxes} el. osobnych`}{report.copies > 1 && ' w jednym'} · {report.parts.reduce((total, part) => total + part.quantity, 0)} formatek{report.copies > 1 && ' łącznie'} · {sheets} {plural(sheets, 'arkusz', 'arkusze', 'arkuszy')}
          </p>
          <p className="tabular font-medium">{quote.missing.length > 0 ? 'Cena: uzupełnij cennik' : `${formatPLN(quote.gross)} brutto`}</p>
        </div>
        {report.warnings.length > 0 && (
          <ul aria-label="Ostrzeżenia" className="mt-3 grid gap-1 rounded-[var(--radius-field)] bg-notice px-4 py-3 text-[0.9375rem]">
            {report.warnings.slice(0, 12).map((warning, index) => (
              <li key={index}>
                {warning.cabinetId ? <button className="text-left underline decoration-line-strong underline-offset-4" onClick={() => select(warning.cabinetId)} type="button">{warning.message}</button> : warning.message}
              </li>
            ))}
            {report.warnings.length > 12 && <li>i jeszcze {report.warnings.length - 12}</li>}
          </ul>
        )}
      </div>

      <div className="min-w-0">
        <div aria-label="Ustawienia" className="mb-5 flex gap-5 border-b border-line" role="group">
          {PANELS.map(({ value, label }) => (
            <button aria-pressed={panel === value} className={cn('-mb-px min-h-11 border-b-2 text-[0.9375rem] font-medium', panel === value ? 'border-ink' : 'border-transparent text-ink-soft')} key={value} onClick={() => setPanel(value)} type="button">
              {label}
            </button>
          ))}
        </div>
        {panel === 'room' && <RoomPanel design={design} onChange={change} />}
        {panel === 'materials' && <MaterialsPanel catalog={catalog} design={design} onChange={change} />}
        {panel === 'cabinets' && (
          <>
            {cabinet ? (
              <>
                <button className="mb-3 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4" onClick={() => setSelected(null)} type="button">
                  Wszystkie szafki
                </button>
                <CabinetPanel cabinet={cabinet} catalog={catalog} onChange={update} onDuplicate={() => add(cabinetShape.parse(cabinet), cabinet)} onRemove={remove} onSave={() => void keep()} />
              </>
            ) : (
              <>
                {design.cabinets.length > 0 && (
                  <ol className="mb-6 divide-y divide-line border-y border-line">
                    {design.cabinets.map((item, index) => (
                      <li key={item.id}>
                        <button className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-[0.9375rem]" onClick={() => select(item.id)} type="button">
                          <span className="min-w-0 truncate">{index + 1}. {item.name}</span>
                          <span className="tabular shrink-0 text-sm text-ink-soft">{item.wall} · {item.width} × {item.height} × {item.depth}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
                <h2 className="font-medium">Dodaj z biblioteki</h2>
                {view === '3d' && (
                  <Select className="mt-3 block" label="Na ścianę" onChange={(value) => setWall(value as Wall)} value={wall}>
                    {WALLS.map((value) => <option key={value} value={value}>{WALL_LABELS[value]}</option>)}
                  </Select>
                )}
                {own.length > 0 && (
                  <section className="mt-4">
                    <h3 className="text-sm text-ink-soft">Własne</h3>
                    <ul>
                      {own.map((item) => (
                        <li className="flex items-center border-b border-line" key={item.id}>
                          <button className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-3 text-left text-[0.9375rem]" onClick={() => add(item.shape)} type="button">
                            <span className="min-w-0 truncate">{item.name}</span>
                            <span className="tabular text-sm text-ink-soft">{item.shape.width}</span>
                          </button>
                          <button
                            aria-label={`Usuń z biblioteki: ${item.name}`}
                            className="icon-btn text-ink-soft"
                            onClick={async () => {
                              if (!window.confirm(`Usunąć „${item.name}” z biblioteki? Szafki w projektach zostaną.`)) return
                              const result = await deleteCabinet(item.id)
                              if (result.ok) setOwn((list) => list.filter((entry) => entry.id !== item.id))
                              else toast.error(result.message)
                            }}
                            type="button"
                          >
                            <Trash2 aria-hidden="true" size={16} strokeWidth={1.7} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {groups.map((group) => (
                  <section className="mt-4" key={group}>
                    <h3 className="text-sm text-ink-soft">{group}</h3>
                    <ul>
                      {LIBRARY.filter((item) => item.group === group).map(({ key, shape }) => (
                        <li className="border-b border-line" key={key}>
                          <button className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-[0.9375rem]" onClick={() => add(shape)} type="button">
                            <span>{shape.name}</span>
                            <span className="tabular text-sm text-ink-soft">{shape.width}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
