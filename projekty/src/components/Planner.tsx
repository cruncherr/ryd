import { Check as Tick, Sparkles, TriangleAlert, Undo2 } from 'lucide-react'
import { useMemo, useRef, useState, type ReactNode } from 'react'

import { defaultBrief, LAYOUTS, type Brief } from '@/lib/brief'
import { cn } from '@/lib/cn'
import { planKitchen } from '@/lib/kitchen'
import { makeKitchen } from '@/lib/kitchenAi'
import { WALLS, type Catalog, type Design, type Wall } from '@/lib/types'
import { Button, Spinner } from '@/ui/Button'
import dynamic from '@/ui/later'

import { Boards, Check, Select } from './CabinetPanel'
import { Elevation } from './Elevation'
import { NumberField } from './NumberField'
import { Plan } from './Plan'

const Scene = dynamic(() => import('./Scene'), { loading: () => <p className="p-6 text-ink-soft">Wczytuję widok 3D…</p> })

type View = '3d' | 'plan' | Wall
const EXAMPLES = ['Dużo szuflad, piekarnik w słupku razem z mikrofalówką, fronty bez uchwytów', 'Lodówka po prawej, wąska zmywarka, szafki górne z klapami aż do sufitu', 'Jasne fronty, blat drewniany, cargo przy płycie i miejsce na zapasy']

/** Rysunek układu na przycisku wyboru: ściany i ciągi szafek z góry. */
function LayoutIcon({ value }: { value: Brief['layout'] }) {
  const runs: Record<Brief['layout'], string> = { prosta: 'M4 4h32v8H4z', 'L-lewa': 'M4 4h32v8H12v16H4z', 'L-prawa': 'M4 4h32v24h-8V12H4z', U: 'M4 4h32v24h-8V12H12v16H4z', dwurzedowa: 'M4 4h32v8H4zM4 20h32v8H4z' }
  return <svg aria-hidden="true" className="h-8 w-10" viewBox="0 0 40 32"><path d={runs[value]} fill="currentColor" /></svg>
}

/** Wymiary i opis → gotowa kuchnia. Każda zmiana wymiaru od razu układa szafki od nowa, a opis i poprawki czyta AI. */
export function Planner({ catalog, initial, warning, acceptLabel, onAccept, onCancel, children }: { catalog: Catalog; initial?: Partial<Brief>; warning?: string; acceptLabel: string; onAccept: (design: Design) => void; onCancel?: () => void; children?: ReactNode }) {
  const [brief, setBrief] = useState<Brief>(() => ({ ...defaultBrief(), ...initial }))
  const [wish, setWish] = useState(initial?.text ?? '')
  const [fix, setFix] = useState('')
  const [past, setPast] = useState<Array<{ brief: Brief; index: number; said: { log: string[]; notes: string[] } | null }>>([])
  const [said, setSaid] = useState<{ log: string[]; notes: string[] } | null>(null)
  const [stepText, setStepText] = useState<string | null>(null)
  const [index, setIndex] = useState(0)
  const [view, setView] = useState<View>('3d')
  const preview = useRef<HTMLDivElement>(null)
  const planned = useMemo(() => planKitchen(brief, catalog), [brief, catalog])
  const plan = planned.plans[Math.min(index, planned.plans.length - 1)]
  const design = plan?.design
  const walls = design ? WALLS.filter((wall) => design.cabinets.some((cabinet) => cabinet.wall === wall)) : []
  const shown: View = view === '3d' || view === 'plan' || walls.includes(view) ? view : '3d'
  const busy = stepText !== null

  const change = (data: Partial<Brief>) => {
    setPast((list) => [...list.slice(-49), { brief, index, said }])
    setBrief({ ...brief, ...data })
    setIndex(0)
    setSaid(null)
  }
  const ask = async (text: string, correcting: boolean) => {
    setStepText('Czytam opis…')
    try {
      const made = await makeKitchen({ brief: correcting ? brief : { ...brief, rows: null }, wish: text, catalog, correcting, onStep: setStepText })
      setPast((list) => [...list.slice(-49), { brief, index, said }])
      setBrief(made.brief)
      setIndex(0)
      setSaid({ log: made.log, notes: made.notes })
      if (correcting) setFix('')
      preview.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    } finally {
      setStepText(null)
    }
  }
  const undo = () => {
    const last = past[past.length - 1]
    if (!last) return
    setPast(past.slice(0, -1))
    setBrief(last.brief)
    setIndex(last.index)
    setSaid(last.said)
  }

  const length = (label: string, key: 'lengthA' | 'lengthLeft' | 'lengthRight' | 'lengthBack' | 'height' | 'worktop' | 'sink' | 'hob', min: number, max: number) => <NumberField label={label} max={max} min={min} onChange={(value) => value !== null && change({ [key]: value })} value={brief[key]} />
  const pick = <K extends 'uppers' | 'lower' | 'fridge' | 'oven' | 'talls' | 'islandWith'>(label: string, key: K, options: Array<[Brief[K], string]>) => (
    <Select label={label} onChange={(value) => change({ [key]: value })} value={brief[key]}>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</Select>
  )
  const { layout, window: glass } = brief
  const bad = plan?.checks.filter(({ ok }) => !ok) ?? []
  const good = plan?.checks.filter(({ ok }) => ok) ?? []
  const notes = [...new Set([...(said?.notes ?? []), ...planned.notes, ...(plan?.notes ?? [])])]

  return (
    <div className="grid gap-7 lg:grid-cols-[24rem_minmax(0,1fr)]" data-wide="">
      <section aria-label="Wymiary i opis" className="min-w-0">
        <fieldset disabled={busy}>
          <legend className="mb-2 font-medium">Układ</legend>
          <div className="grid grid-cols-3 gap-2">
            {LAYOUTS.map(({ value, label, hint }) => (
              <button aria-pressed={layout === value} className={cn('grid justify-items-center gap-1 rounded-[var(--radius-field)] border px-1 py-2.5 text-center text-sm', layout === value ? 'border-brand bg-brand text-paper' : 'border-line-strong text-ink hover:border-ink')} key={value} onClick={() => change({ layout: value, rows: null })} title={hint} type="button">
                <LayoutIcon value={value} />
                {label}
              </button>
            ))}
          </div>
          <h2 className="mt-6 mb-2 font-medium">Wymiary całej zabudowy</h2>
          <div className="grid grid-cols-2 gap-3">
            {length(layout === 'prosta' ? 'Długość' : 'Główna ściana', 'lengthA', 1200, 9000)}
            {(layout === 'L-lewa' || layout === 'U') && length('Lewa ściana', 'lengthLeft', 1000, 9000)}
            {(layout === 'L-prawa' || layout === 'U') && length('Prawa ściana', 'lengthRight', 1000, 9000)}
            {layout === 'dwurzedowa' && length('Drugi ciąg', 'lengthBack', 900, 9000)}
            {length('Wysokość mebli', 'height', 1900, 3000)}
          </div>
          {layout !== 'prosta' && layout !== 'dwurzedowa' && <p className="mt-2 text-sm text-ink-soft">Boczną ścianę mierz od samego rogu.</p>}
          <p className="mt-2 text-sm text-ink-soft">Wysokość licz od podłogi do góry najwyższych szafek.</p>
          <label className="mt-6 block">
            <span className="mb-1 block font-medium">Czego oczekujesz?</span>
            <textarea className="field-input min-h-28 px-3 py-2.5" maxLength={1500} onChange={(event) => setWish(event.target.value)} placeholder={`np. ${EXAMPLES[0]}`} value={wish} />
          </label>
          {wish === '' && (
            <div className="mt-2 grid gap-1.5">
              {EXAMPLES.map((text) => <button className="rounded-lg bg-ink/5 px-3 py-2 text-left text-sm hover:bg-ink/10" key={text} onClick={() => setWish(text)} type="button">{text}</button>)}
            </div>
          )}
        </fieldset>
        <Button className="mt-4 w-full" disabled={!wish.trim()} loading={busy} onClick={() => void ask(wish, false)} variant="brand">
          {!busy && <Sparkles aria-hidden="true" size={18} />}
          Zrób projekt z opisu
        </Button>
        <p aria-live="polite" className="mt-2 min-h-5 text-sm text-ink-soft">{stepText ?? 'Opis czyta AI. Nie wpisuj nazwisk ani adresów.'}</p>

        <details className="mt-4 border-t border-line pt-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium">Wszystkie ustawienia</summary>
          <fieldset className="grid grid-cols-2 gap-3 pt-2 pb-4" disabled={busy}>
            {pick('Szafki górne', 'uppers', [['drzwi', 'Drzwi'], ['klapy', 'Klapy do góry'], ['otwarte', 'Półki otwarte'], ['brak', 'Bez górnych']])}
            {pick('Na dole', 'lower', [['mieszane', 'Drzwi z szufladą'], ['szuflady', 'Głównie szuflady'], ['drzwi', 'Głównie drzwi']])}
            {pick('Lodówka', 'fridge', [['zabudowa', 'Do zabudowy'], ['wolnostojaca', 'Wolnostojąca'], ['brak', 'Bez lodówki']])}
            {pick('Piekarnik', 'oven', [['pod-plyta', 'Pod płytą'], ['slupek', 'W słupku'], ['brak', 'Bez piekarnika']])}
            <Select label="Zmywarka" onChange={(value) => change({ dishwasher: Number(value) as Brief['dishwasher'] })} value={`${brief.dishwasher}`}>
              <option value="600">60 cm</option>
              <option value="450">45 cm</option>
              <option value="0">Bez zmywarki</option>
            </Select>
            {pick('Wysokie słupki', 'talls', [['auto', 'Gdzie lepiej'], ['lewa', 'Po lewej'], ['prawa', 'Po prawej']])}
            {length('Wysokość blatu', 'worktop', 860, 1000)}
            {length('Szafka zlewowa', 'sink', 450, 900)}
            {brief.oven !== 'pod-plyta' && length('Szafka pod płytę', 'hob', 600, 900)}
            <div className="col-span-2 grid grid-cols-2 gap-x-3">
              <Check checked={brief.microwave} label="Mikrofalówka" onChange={(microwave) => change({ microwave })} />
              <Check checked={brief.hood} label="Okap w szafce" onChange={(hood) => change({ hood })} />
              <Check checked={brief.cargo} label="Cargo przy płycie" onChange={(cargo) => change({ cargo })} />
              <Check checked={brief.pantry} label="Słupek na zapasy" onChange={(pantry) => change({ pantry })} />
              <Check checked={brief.handles} label="Uchwyty" onChange={(handles) => change({ handles })} />
              {layout !== 'prosta' && <Check checked={brief.upperSides} label="Górne wszędzie" onChange={(upperSides) => change({ upperSides })} />}
              {layout !== 'dwurzedowa' && <Check checked={brief.island !== null} label="Wyspa" onChange={(on) => change({ island: on ? 1800 : null })} />}
              <Check checked={glass !== null} label="Okno" onChange={(on) => change({ window: on ? { wall: 'A', from: Math.round(brief.lengthA / 2 - 600), width: 1200, sill: 1000, height: 1200 } : null })} />
            </div>
            {brief.island !== null && layout !== 'dwurzedowa' && (
              <>
                <NumberField label="Długość wyspy" max={4000} min={800} onChange={(island) => change({ island })} value={brief.island} />
                {pick('W wyspie', 'islandWith', [['szuflady', 'Szuflady'], ['plyta', 'Płyta'], ['zlew', 'Zlew']])}
              </>
            )}
            {(brief.island !== null || layout === 'dwurzedowa') && <NumberField className="col-span-2" empty label="Od ściany do przeciwległej ściany" max={12000} min={1800} onChange={(roomDepth) => change({ roomDepth })} placeholder="jeśli znasz" value={brief.roomDepth} />}
            {glass && (
              <>
                <Select className="col-span-2 block" label="Ściana z oknem" onChange={(wall) => change({ window: { ...glass, wall: wall as 'A' } })} value={glass.wall}>
                  <option value="A">Główna</option>
                  <option value="lewa">Lewa</option>
                  <option value="prawa">Prawa</option>
                </Select>
                {([['from', glass.wall === 'A' ? 'Od lewej' : 'Od rogu', 0, 9000], ['width', 'Szerokość okna', 300, 5000], ['sill', 'Parapet nad podłogą', 0, 2000], ['height', 'Wysokość okna', 300, 2500]] as const).map(([key, label, min, max]) => (
                  <NumberField key={key} label={label} max={max} min={min} onChange={(value) => value !== null && change({ window: { ...glass, [key]: value } })} value={glass[key]} />
                ))}
              </>
            )}
            {([['front', 'Fronty dolne i słupki', 'Domyślne'], ['frontUpper', 'Fronty górne', 'Takie jak dolne'], ['body', 'Korpusy', 'Domyślne']] as const).map(([key, label, none]) => (
              <Select className="col-span-2 block" key={key} label={label} onChange={(value) => change({ [key]: value || null })} value={brief[key] ?? ''}>
                <option value="">{none}</option>
                <Boards catalog={catalog} ordered={key !== 'body'} />
              </Select>
            ))}
            <Select className="col-span-2 block" label="Blat" onChange={(value) => change({ top: value || null })} value={brief.top ?? ''}>
              <option value="">Domyślny</option>
              {catalog.boards.filter(({ use }) => use === 'worktop').map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </Select>
          </fieldset>
        </details>
      </section>

      <section aria-label="Projekt kuchni" className="min-w-0 scroll-mt-4" ref={preview}>
        {!plan || !design ? (
          <p className="rounded-[var(--radius-field)] bg-notice px-4 py-3" role="status">Na tej długości nie mieszczą się nawet zlew i płyta. Zwiększ wymiary albo zmień układ.</p>
        ) : (
          <>
            <div aria-label="Widok kuchni" className="scroll-row !my-0 flex gap-1 pb-2" role="group">
              {([['3d', 'Widok 3D'], ['plan', 'Z góry'], ...walls.map((wall) => [wall, `Ściana ${wall}`])] as Array<[View, string]>).map(([value, label]) => (
                <button aria-pressed={shown === value} className={cn('min-h-11 shrink-0 rounded-lg px-3 text-sm font-medium', shown === value ? 'bg-ink text-paper' : 'hover:bg-ink/7')} key={value} onClick={() => setView(value)} type="button">{label}</button>
              ))}
            </div>
            <div className="relative h-[52svh] min-h-80 overflow-hidden rounded-[var(--radius-panel)] border border-line-strong bg-stage lg:h-[min(36rem,60svh)]">
              {shown === '3d' && <div aria-label="Wizualizacja 3D kuchni" className="h-full touch-none" role="group"><Scene catalog={catalog} design={design} fronts hidden={() => false} look="solid" onMenu={() => undefined} onMove={() => undefined} onOpen={() => undefined} onSelect={() => undefined} outline reset={0} selected={[]} /></div>}
              {shown === 'plan' && <div className="h-full p-3"><Plan catalog={catalog} design={design} hidden={() => false} onMove={() => undefined} onOpen={() => undefined} onSelect={() => undefined} selected={[]} /></div>}
              {shown !== '3d' && shown !== 'plan' && <div className="grid h-full place-items-center overflow-auto p-3 [&>svg]:max-h-full"><Elevation catalog={catalog} design={design} wall={shown} /></div>}
              {busy && <p className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-ink/85 px-4 py-3 text-sm text-paper"><Spinner />{stepText}</p>}
            </div>

            {planned.plans.length > 1 && (
              <div aria-label="Warianty" className="mt-4 grid gap-2 sm:grid-cols-2" role="group">
                {planned.plans.map((item, at) => (
                  <button aria-pressed={item === plan} className={cn('rounded-[var(--radius-field)] border px-3 py-2.5 text-left text-sm', item === plan ? 'border-brand bg-brand/7' : 'border-line-strong hover:border-ink')} key={at} onClick={() => setIndex(at)} type="button">
                    <span className="block font-medium">Wariant {at + 1}</span>
                    <span className="block text-ink-soft">{item.title}</span>
                  </button>
                ))}
              </div>
            )}

            <form
              className="mt-5"
              onSubmit={(event) => {
                event.preventDefault()
                if (fix.trim() && !busy) void ask(fix, true)
              }}
            >
              <label>
                <span className="mb-1 block font-medium">Co poprawić?</span>
                <input className="field-input" disabled={busy} maxLength={500} onChange={(event) => setFix(event.target.value)} placeholder="np. zamień miejscami zlew i płytę, dodaj szuflady 80 cm" value={fix} />
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button disabled={!fix.trim() || busy} size="sm" type="submit">Popraw projekt</Button>
                <Button disabled={past.length === 0 || busy} onClick={undo} size="sm" variant="secondary"><Undo2 aria-hidden="true" size={16} />Cofnij zmianę</Button>
                {brief.rows && <Button disabled={busy} onClick={() => change({ rows: null })} size="sm" variant="secondary">Ułóż kolejność od nowa</Button>}
              </div>
            </form>

            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <div>
                <h2 className="mb-2 font-medium">Kontrola projektu</h2>
                <ul className="grid gap-2 text-[0.9375rem]">
                  {[...bad, ...good].map(({ ok, text }) => (
                    <li className="flex gap-2" key={text}>
                      {ok ? <Tick aria-label="Dobrze" className="mt-0.5 shrink-0 text-success" size={18} /> : <TriangleAlert aria-label="Uwaga" className="mt-0.5 shrink-0 text-danger" size={18} />}
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-sm text-ink-soft">{said?.log.length ? said.log.join(' ') : `Program porównał ${planned.tried} układów i wybrał najlepszy.`}</p>
              </div>
              <div>
                <h2 className="mb-2 font-medium">Szafki po kolei</h2>
                <dl className="grid gap-2 text-[0.9375rem]">
                  {plan.rows.map(({ label, items }) => (
                    <div key={label}>
                      <dt className="text-sm text-ink-soft">{label}</dt>
                      <dd className="tabular">{items.join(' · ')}</dd>
                    </div>
                  ))}
                </dl>
                {notes.length > 0 && <ul className="mt-4 list-disc rounded-[var(--radius-field)] bg-notice py-3 pr-4 pl-9 text-[0.9375rem]">{notes.map((note) => <li key={note}>{note}</li>)}</ul>}
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-line pt-5">
              <Button disabled={busy} onClick={() => onAccept(design)} variant="brand">{acceptLabel}</Button>
              {onCancel && <Button disabled={busy} onClick={onCancel} variant="secondary">Anuluj</Button>}
              {warning && <p className="min-w-0 flex-1 basis-60 text-sm text-ink-soft">{warning}</p>}
            </div>
            {children}
          </>
        )}
        {!plan && onCancel && <Button className="mt-4" onClick={onCancel} variant="secondary">Anuluj</Button>}
      </section>
    </div>
  )
}
