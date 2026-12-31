'use client'

import { Plus, X } from 'lucide-react'
import { useState } from 'react'

import { useAction } from '@/components/production/Work'
import { Button } from '@/components/ui/Button'
import { refreshCatalog, savePricing } from '@/lib/projects/actions'
import type { Pricing } from '@/lib/projects/types'

import { NumberField } from './NumberField'

/** Ustawienia tej jednej wyceny. Puste pole znaczy „jak w cenniku”. */
export function PricingForm({ id, pricing, defaults }: { id: number; pricing: Pricing; defaults: { margin: number | null; vat: number } }) {
  const [draft, setDraft] = useState(pricing)
  const { pending, run } = useAction()
  const set = (change: Partial<Pricing>) => setDraft((current) => ({ ...current, ...change }))
  const extra = (index: number, change: Partial<Pricing['extras'][number]>) => set({ extras: draft.extras.map((item, at) => (at === index ? { ...item, ...change } : item)) })
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        run(() => savePricing(id, { ...draft, extras: draft.extras.filter((item) => item.name.trim()) }))
      }}
    >
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <NumberField decimals empty label="Marża" max={500} onChange={(margin) => set({ margin })} placeholder={defaults.margin === null ? 'brak w cenniku' : `${defaults.margin} (cennik)`} unit="%" value={draft.margin} />
        <NumberField decimals label="Rabat" max={100} onChange={(discount) => set({ discount: discount ?? 0 })} unit="%" value={draft.discount} />
        <label>
          <span className="mb-1 block text-[0.8125rem] font-medium">VAT</span>
          <select className="select-arrow field-input min-h-11 px-3 py-2" onChange={(event) => set({ vat: event.target.value === '' ? null : (Number(event.target.value) as 0 | 8 | 23) })} value={draft.vat ?? ''}>
            <option value="">{defaults.vat}% (cennik)</option>
            <option value="23">23%</option>
            <option value="8">8%</option>
            <option value="0">0%</option>
          </select>
        </label>
        <NumberField label="Oferta ważna" max={365} min={1} onChange={(validDays) => set({ validDays: validDays ?? 14 })} unit="dni" value={draft.validDays} />
      </div>
      <fieldset>
        <legend className="mb-2 font-medium">Dodatkowe pozycje</legend>
        <div className="grid gap-3">
          {draft.extras.map((item, index) => (
            <div className="flex items-end gap-2" key={item.id}>
              <label className="min-w-0 flex-1">
                <span className="mb-1 block text-[0.8125rem] font-medium">Nazwa</span>
                <input className="field-input min-h-11 px-3 py-2" maxLength={120} onChange={(event) => extra(index, { name: event.target.value })} placeholder="np. zlew, oświetlenie" value={item.name} />
              </label>
              <NumberField className="w-32" decimals label="Netto" max={1000000} onChange={(amount) => extra(index, { amount: amount ?? 0 })} unit="zł" value={item.amount} />
              <button aria-label={`Usuń pozycję ${item.name || index + 1}`} className="icon-btn shrink-0" onClick={() => set({ extras: draft.extras.filter((_, at) => at !== index) })} type="button">
                <X aria-hidden="true" size={17} strokeWidth={1.75} />
              </button>
            </div>
          ))}
          <button className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-medium underline underline-offset-4" onClick={() => set({ extras: [...draft.extras, { id: crypto.randomUUID(), name: '', amount: 0 }] })} type="button">
            <Plus aria-hidden="true" size={16} /> Dodaj pozycję
          </button>
        </div>
      </fieldset>
      <label>
        <span className="field-label">Uwagi na ofercie dla klienta</span>
        <textarea className="field-input" maxLength={2000} onChange={(event) => set({ note: event.target.value })} rows={3} value={draft.note} />
      </label>
      <Button className="justify-self-start" loading={pending} type="submit" variant="brand">
        Przelicz i zapisz
      </Button>
    </form>
  )
}

export function RefreshCatalog({ id }: { id: number }) {
  const { pending, run } = useAction()
  return (
    <Button loading={pending} onClick={() => window.confirm('Pobrać do tego projektu aktualny cennik? Wycena może się zmienić.') && run(() => refreshCatalog(id))} size="sm" variant="secondary">
      Pobierz aktualny cennik
    </Button>
  )
}
