import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import { useAction } from '@/ui/action'
import { Button } from '@/ui/Button'
import { saveCatalog } from '@/lib/actions'
import { ACCESSORY_MODELS, EDGE_MODELS, HARDWARE_MODELS } from '@/lib/producers'
import { HARDWARE, type Accessory, type Board, type Catalog, type Edge } from '@/lib/types'

import { NumberField } from './NumberField'
import { DrawerFields, ProducerBoards, Suggestions } from './Producers'

const USES = [
  { value: 'board', label: 'Korpus i front' },
  { value: 'back', label: 'Plecy i dna' },
  { value: 'worktop', label: 'Blat' },
] as const

const RATES: Array<{ key: keyof Catalog['rates']; label: string; unit: string }> = [
  { key: 'cutPerSheet', label: 'Rozkrój arkusza', unit: 'zł' },
  { key: 'edgingPerMeter', label: 'Oklejanie metra', unit: 'zł' },
  { key: 'perCabinet', label: 'Wykonanie szafki', unit: 'zł' },
  { key: 'perDrawer', label: 'Wykonanie szuflady', unit: 'zł' },
  { key: 'assemblyPerCabinet', label: 'Montaż szafki u klienta', unit: 'zł' },
  { key: 'transport', label: 'Transport', unit: 'zł' },
]

const Remove = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button aria-label={`Usuń: ${label}`} className="icon-btn shrink-0 self-end text-ink-soft" onClick={onClick} type="button">
    <Trash2 aria-hidden="true" size={18} strokeWidth={1.6} />
  </button>
)

const Add = ({ children, onClick }: { children: string; onClick: () => void }) => (
  <button className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-4" onClick={onClick} type="button">
    <Plus aria-hidden="true" size={16} /> {children}
  </button>
)

export function CatalogForm({ catalog }: { catalog: Catalog }) {
  const [draft, setDraft] = useState(catalog)
  const [dirty, setDirty] = useState(false)
  const { pending, run } = useAction()
  const set = (change: Partial<Catalog>) => {
    setDraft((current) => ({ ...current, ...change }))
    setDirty(true)
  }
  const boardAt = (id: string, change: Partial<Board>) => set({ boards: draft.boards.map((item) => (item.id === id ? { ...item, ...change } : item)) })
  const edgeAt = (id: string, change: Partial<Edge>) => set({ edges: draft.edges.map((item) => (item.id === id ? { ...item, ...change } : item)) })
  const accessoryAt = (id: string, change: Partial<Accessory>) => set({ accessories: draft.accessories.map((item) => (item.id === id ? { ...item, ...change } : item)) })
  const { rules } = draft

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  return (
    <form
      className="grid gap-12"
      data-wide=""
      onSubmit={(event) => {
        event.preventDefault()
        run(() => saveCatalog(draft), () => setDirty(false))
      }}
    >
      <section>
        <h2 className="display-4">Płyty i blaty</h2>
        <ul className="mt-4 grid gap-5">
          {draft.boards.map((item) => (
            <li className="grid grid-cols-2 gap-3 border-b border-line pb-5 sm:grid-cols-4 xl:grid-cols-[minmax(0,2.6fr)_minmax(0,1.2fr)_5rem_6rem_6rem_7rem_3.5rem_4.5rem_4.5rem_2.75rem]" key={item.id}>
              <label className="col-span-2 min-w-0 xl:col-span-1">
                <span className="mb-1 block text-[0.8125rem] font-medium">Nazwa</span>
                <input className="field-input min-h-11 px-3 py-2" maxLength={120} onChange={(event) => boardAt(item.id, { name: event.target.value })} required value={item.name} />
              </label>
              <label className="min-w-0">
                <span className="mb-1 block text-[0.8125rem] font-medium">Na co</span>
                <select className="select-arrow field-input min-h-11 px-3 py-2" onChange={(event) => boardAt(item.id, { use: event.target.value as Board['use'], ...(event.target.value !== 'board' && { ordered: false }) })} value={item.use}>
                  {USES.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <NumberField decimals label="Grubość" max={80} min={1} onChange={(value) => boardAt(item.id, { thickness: value ?? 18 })} unit="" value={item.thickness} />
              <NumberField label="Długość" max={6000} min={200} onChange={(value) => boardAt(item.id, { sheetLength: value ?? 2800 })} unit="" value={item.sheetLength} />
              <NumberField label="Szerokość" max={3000} min={100} onChange={(value) => boardAt(item.id, { sheetWidth: value ?? 2070 })} unit="" value={item.sheetWidth} />
              <NumberField decimals empty label={item.ordered ? 'Cena za m²' : 'Cena szt.'} max={1000000} onChange={(price) => boardAt(item.id, { price })} placeholder="brak" unit="zł" value={item.price} />
              <label className="min-w-0">
                <span className="mb-1 block text-[0.8125rem] font-medium">Kolor</span>
                <input className="h-11 w-full cursor-pointer rounded-[var(--radius-field)] border border-line-strong bg-surface p-1" onChange={(event) => boardAt(item.id, { color: event.target.value })} type="color" value={item.color} />
              </label>
              <label className="min-w-0">
                <span className="mb-1 block text-[0.8125rem] font-medium">Rysunek</span>
                <span className="flex h-11 items-center">
                  <input aria-label={`Rysunek drewna, bez obracania: ${item.name}`} checked={item.grain} className="size-5 accent-brand" onChange={(event) => boardAt(item.id, { grain: event.target.checked })} type="checkbox" />
                </span>
              </label>
              <label className="min-w-0">
                <span className="mb-1 block text-[0.8125rem] font-medium">Na wymiar</span>
                <span className="flex h-11 items-center">
                  <input aria-label={`Zamawiane gotowe na wymiar: ${item.name}`} checked={item.ordered} className="size-5 accent-brand" disabled={item.use !== 'board'} onChange={(event) => boardAt(item.id, { ordered: event.target.checked })} type="checkbox" />
                </span>
              </label>
              {item.check && (
                <p className="col-span-full text-sm xl:order-last">
                  <span className="font-medium text-danger">Format typowy, do potwierdzenia.</span>{' '}
                  <button className="min-h-11 underline underline-offset-4" onClick={() => boardAt(item.id, { check: false })} type="button">Format i grubość się zgadzają</button>
                </p>
              )}
              <Remove label={item.name} onClick={() => set({ boards: draft.boards.filter(({ id }) => id !== item.id) })} />
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-ink-soft">„Rysunek” oznacza wzór drewna: takich formatek program nie obraca przy rozkroju. „Na wymiar” zaznacz przy tym, co kupujesz gotowe, np. przy frontach ze szkła: program poda wymiary do zamówienia i nie policzy cięcia.</p>
        <Add onClick={() => set({ boards: [...draft.boards, { id: crypto.randomUUID(), name: 'Nowa płyta', use: 'board', thickness: 18, sheetLength: 2800, sheetWidth: 2070, grain: false, ordered: false, color: '#d9d5cc', price: null, check: false }] })}>Dodaj płytę ręcznie</Add>
        <ProducerBoards onAdd={(item) => set({ boards: [...draft.boards, item] })} />
      </section>

      <section>
        <h2 className="display-4">Obrzeża</h2>
        <ul className="mt-4 grid gap-4">
          {draft.edges.map((item) => (
            <li className="flex flex-wrap items-end gap-3" key={item.id}>
              <label className="min-w-48 flex-1">
                <span className="mb-1 block text-[0.8125rem] font-medium">Nazwa</span>
                <input className="field-input min-h-11 px-3 py-2" maxLength={120} list="obrzeza" onChange={(event) => edgeAt(item.id, { name: event.target.value })} required value={item.name} />
              </label>
              <NumberField className="w-28" decimals label="Grubość" max={5} onChange={(value) => edgeAt(item.id, { thickness: value ?? 0 })} value={item.thickness} />
              <NumberField className="w-32" decimals empty label="Cena metra" onChange={(price) => edgeAt(item.id, { price })} placeholder="brak" unit="zł" value={item.price} />
              <Remove label={item.name} onClick={() => set({ edges: draft.edges.filter(({ id }) => id !== item.id) })} />
            </li>
          ))}
        </ul>
        <Suggestions id="obrzeza" names={EDGE_MODELS} />
        <Add onClick={() => set({ edges: [...draft.edges, { id: crypto.randomUUID(), name: 'Nowe obrzeże', thickness: 1, price: null }] })}>Dodaj obrzeże</Add>
      </section>

      <section>
        <h2 className="display-4">Okucia</h2>
        <p className="mt-2 max-w-[70ch] text-ink-soft">Zacznij wpisywać producenta, a lista podpowie znane serie. Możesz też wpisać dowolny inny produkt z numerem. Nazwa trafi na rozpiskę i do wyceny.</p>
        <ul className="mt-4 grid gap-4">
          {HARDWARE.map(({ value, label, unit }) => (
            <li className="flex flex-wrap items-end gap-3" key={value}>
              <label className="min-w-48 flex-1">
                <span className="mb-1 block text-[0.8125rem] font-medium">{label}</span>
                <input
                  className="field-input min-h-11 px-3 py-2"
                  disabled={value === 'slide' && draft.drawer.kind === 'box'}
                  list={`okucie-${value}`}
                  maxLength={120}
                  onChange={(event) => set({ models: { ...draft.models, [value]: event.target.value } })}
                  placeholder="producent i model"
                  value={value === 'slide' && draft.drawer.kind === 'box' ? draft.drawer.name : (draft.models[value] ?? '')}
                />
                <Suggestions id={`okucie-${value}`} names={HARDWARE_MODELS[value]} />
              </label>
              <NumberField className="w-36" decimals empty label="Cena" onChange={(price) => set({ hardware: { ...draft.hardware, [value]: price } })} placeholder="brak" unit={`zł / ${unit}`} value={draft.hardware[value] ?? null} />
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="display-4">Szuflady</h2>
        <DrawerFields drawer={draft.drawer} onChange={(drawer) => set({ drawer })} />
      </section>

      <section>
        <h2 className="display-4">Akcesoria</h2>
        <p className="mt-2 max-w-[70ch] text-ink-soft">Podnośniki, kosze cargo, oświetlenie, sortowniki i inne rzeczy, których liczbę podajesz sam. W projekcie dodasz je w zakładce Materiały.</p>
        <ul className="mt-4 grid gap-4">
          {draft.accessories.map((item) => (
            <li className="flex flex-wrap items-end gap-3" key={item.id}>
              <label className="min-w-48 flex-1">
                <span className="mb-1 block text-[0.8125rem] font-medium">Nazwa</span>
                <input className="field-input min-h-11 px-3 py-2" list="akcesoria" maxLength={120} onChange={(event) => accessoryAt(item.id, { name: event.target.value })} placeholder="producent i model" required value={item.name} />
              </label>
              <NumberField className="w-36" decimals empty label="Cena" onChange={(price) => accessoryAt(item.id, { price })} placeholder="brak" unit="zł / szt." value={item.price} />
              <Remove label={item.name || 'akcesorium'} onClick={() => set({ accessories: draft.accessories.filter(({ id }) => id !== item.id) })} />
            </li>
          ))}
        </ul>
        <Suggestions id="akcesoria" names={ACCESSORY_MODELS} />
        <Add onClick={() => set({ accessories: [...draft.accessories, { id: crypto.randomUUID(), name: '', price: null }] })}>Dodaj akcesorium</Add>
      </section>

      <section>
        <h2 className="display-4">Praca, marża i VAT</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {RATES.map(({ key, label, unit }) => (
            <NumberField decimals empty key={key} label={label} onChange={(price) => set({ rates: { ...draft.rates, [key]: price } })} placeholder="brak" unit={unit} value={draft.rates[key]} />
          ))}
          <NumberField decimals empty label="Marża" max={500} onChange={(margin) => set({ margin })} placeholder="brak" unit="%" value={draft.margin} />
          <label>
            <span className="mb-1 block text-[0.8125rem] font-medium">VAT</span>
            <select className="select-arrow field-input min-h-11 px-3 py-2" onChange={(event) => set({ vat: Number(event.target.value) as Catalog['vat'] })} value={draft.vat}>
              <option value={23}>23%</option>
              <option value={8}>8%</option>
              <option value={0}>0%</option>
            </select>
          </label>
        </div>
        <p className="mt-3 text-sm text-ink-soft">Jeśli czegoś nie liczysz osobno, wpisz 0. Stawkę VAT dla montażu w mieszkaniu potwierdź z księgowością.</p>
      </section>

      <section>
        <h2 className="display-4">Zasady konstrukcji</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <NumberField decimals label="Szczelina frontów" max={10} onChange={(gap) => set({ rules: { ...rules, gap: gap ?? 3 } })} value={rules.gap} />
          <NumberField decimals label="Rzaz piły" max={10} onChange={(kerf) => set({ rules: { ...rules, kerf: kerf ?? 4 } })} value={rules.kerf} />
          <NumberField label="Obrównanie arkusza" max={50} onChange={(trim) => set({ rules: { ...rules, trim: trim ?? 10 } })} value={rules.trim} />
          <NumberField label="Luz na prowadnice" max={100} onChange={(value) => set({ rules: { ...rules, drawerClearance: value ?? 26 } })} value={rules.drawerClearance} />
          <NumberField label="Rozstaw uchwytu" max={1000} onChange={(value) => set({ rules: { ...rules, handleSpacing: value ?? 128 } })} value={rules.handleSpacing} />
        </div>
      </section>

      <div className="sticky bottom-20 z-10 flex items-center gap-4 rounded-full border border-line bg-paper p-2 pl-5 md:bottom-4">
        <p className="flex-1 text-sm text-ink-soft">{dirty ? 'Masz niezapisane zmiany.' : 'Wszystko zapisane.'}</p>
        <Button disabled={!dirty} loading={pending} type="submit" variant="brand">
          Zapisz cennik
        </Button>
      </div>
    </form>
  )
}
