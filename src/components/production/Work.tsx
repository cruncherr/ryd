'use client'

import { Minus, Plus, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useId, useState, useTransition, type ReactNode } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import {
  addEntry,
  addExtra,
  approveDay,
  removeExtra,
  returnDay,
  saveDetails,
  setEntryQuantity,
  setExtraAmount,
  submitDay,
  withdrawDay,
  type ActionResult,
} from '@/lib/production/actions'
import type { Segment } from '@/lib/production/parts'

/** Uruchamia zapis, pilnuje podwójnych kliknięć i mówi, co się stało. */
export function useAction() {
  const [pending, start] = useTransition()
  const run = (action: () => Promise<ActionResult>, after?: () => void) =>
    start(async () => {
      try {
        const result = await action()
        if (result.ok) {
          if (result.message) toast(result.message)
          after?.()
        } else toast.error(result.message)
      } catch {
        toast.error('Nie udało się zapisać. Sprawdź internet i spróbuj ponownie.')
      }
    })
  return { pending, run }
}

function Stepper({ value, min, max, label, disabled, onChange }: { value: number; min: number; max: number; label: string; disabled?: boolean; onChange: (value: number) => void }) {
  const button = 'grid size-11 place-items-center rounded-full transition-transform duration-150 ease-out active:scale-90 disabled:opacity-35'
  return (
    <div aria-label={label} className="flex h-11 shrink-0 items-center rounded-full border border-line-strong bg-surface" role="group">
      <button aria-label="Mniej" className={button} disabled={disabled || value <= min} onClick={() => onChange(value - 1)} type="button">
        <Minus aria-hidden="true" size={16} strokeWidth={1.75} />
      </button>
      <span aria-live="polite" className="tabular min-w-7 text-center font-medium">
        {value}
      </span>
      <button aria-label="Więcej" className={button} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} type="button">
        <Plus aria-hidden="true" size={16} strokeWidth={1.75} />
      </button>
    </div>
  )
}

type AddWorkProps = { date: string; cardId: number; partId: string; segment: Segment; label: string; orderId?: number; itemId?: string; max?: number }

/** Wpisanie wykonanego elementu do dnia pracy. Przy zamówieniu od razu proponuje tyle sztuk, ile zostało. */
export function AddWork({ date, cardId, partId, segment, label, orderId, itemId, max = 200 }: AddWorkProps) {
  const start = orderId ? max : 1
  const [value, setValue] = useState(start)
  const { pending, run } = useAction()
  const quantity = Math.min(Math.max(value, 1), max)
  return (
    <div className="flex items-center gap-2 print:hidden">
      <Stepper disabled={pending} label={`Liczba sztuk: ${label}`} max={max} min={1} onChange={setValue} value={quantity} />
      <Button
        aria-label={`Wpisz do dnia: ${label}`}
        className="h-11"
        loading={pending}
        onClick={() => run(() => addEntry(date, { cardId, partId, segment, quantity, orderId, itemId }), () => setValue(1))}
        size="sm"
        variant="brand"
      >
        Wpisz
      </Button>
    </div>
  )
}

export function EntryQuantity({ date, entryId, quantity, label }: { date: string; entryId: string; quantity: number; label: string }) {
  const { pending, run } = useAction()
  return (
    <div aria-busy={pending} className={cn('flex items-center gap-1 transition-opacity duration-150', pending && 'opacity-60')}>
      <Stepper disabled={pending} label={`Liczba sztuk: ${label}`} max={200} min={1} onChange={(value) => run(() => setEntryQuantity(date, entryId, value))} value={quantity} />
      <button aria-label={`Usuń: ${label}`} className="icon-btn text-ink-soft" disabled={pending} onClick={() => run(() => setEntryQuantity(date, entryId, 0))} type="button">
        <Trash2 aria-hidden="true" size={18} strokeWidth={1.6} />
      </button>
    </div>
  )
}

export function RemoveExtra({ date, extraId, label }: { date: string; extraId: string; label: string }) {
  const { pending, run } = useAction()
  return (
    <button aria-label={`Usuń: ${label}`} className="icon-btn text-ink-soft" disabled={pending} onClick={() => run(() => removeExtra(date, extraId))} type="button">
      <Trash2 aria-hidden="true" size={18} strokeWidth={1.6} />
    </button>
  )
}

/** Praca, której nie ma na rysunkach: sprzątanie, naprawa, załadunek. Kwotę ustala właściciel. */
export function ExtraForm({ date }: { date: string }) {
  const { pending, run } = useAction()
  const id = useId()
  return (
    <form
      className="grid gap-4 sm:grid-cols-[1fr_8rem_auto] sm:items-end"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const data = new FormData(form)
        const minutes = String(data.get('minutes') ?? '')
        run(
          () => addExtra(date, { description: String(data.get('description') ?? ''), minutes: minutes ? Number(minutes) : null }),
          () => form.reset(),
        )
      }}
    >
      <div>
        <label className="field-label" htmlFor={`${id}-opis`}>
          Co zostało zrobione
        </label>
        <input className="field-input" id={`${id}-opis`} maxLength={300} minLength={3} name="description" placeholder="np. załadunek mebli" required />
      </div>
      <div>
        <label className="field-label" htmlFor={`${id}-czas`}>
          Czas (min)
        </label>
        <input className="field-input" id={`${id}-czas`} inputMode="numeric" max={1440} min={0} name="minutes" type="number" />
      </div>
      <Button className="h-13" loading={pending} type="submit" variant="secondary">
        Dodaj
      </Button>
    </form>
  )
}

type Details = { start: string; end: string; breakMinutes: string; workerNote: string }

export function DetailsForm({ date, initial }: { date: string; initial: Details }) {
  const { pending, run } = useAction()
  const id = useId()
  return (
    <form
      className="grid grid-cols-2 gap-4 sm:grid-cols-3"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const text = (name: string) => String(data.get(name) ?? '')
        run(async () => {
          const result = await saveDetails(date, {
            start: text('start'),
            end: text('end'),
            breakMinutes: text('breakMinutes') ? Number(text('breakMinutes')) : null,
            workerNote: text('workerNote'),
          })
          return result.ok ? { ok: true, message: 'Zapisano godziny i uwagi.' } : result
        })
      }}
    >
      <div>
        <label className="field-label" htmlFor={`${id}-od`}>
          Początek
        </label>
        <input className="field-input" defaultValue={initial.start} id={`${id}-od`} name="start" type="time" />
      </div>
      <div>
        <label className="field-label" htmlFor={`${id}-do`}>
          Koniec
        </label>
        <input className="field-input" defaultValue={initial.end} id={`${id}-do`} name="end" type="time" />
      </div>
      <div className="col-span-2 sm:col-span-1">
        <label className="field-label" htmlFor={`${id}-przerwa`}>
          Przerwa (min)
        </label>
        <input className="field-input" defaultValue={initial.breakMinutes} id={`${id}-przerwa`} inputMode="numeric" max={600} min={0} name="breakMinutes" type="number" />
      </div>
      <div className="col-span-2 sm:col-span-3">
        <label className="field-label" htmlFor={`${id}-uwagi`}>
          Uwagi do właściciela
        </label>
        <textarea className="field-input min-h-24 resize-y" defaultValue={initial.workerNote} id={`${id}-uwagi`} maxLength={1000} name="workerNote" placeholder="np. zabrakło tkaniny na jeden bok" rows={3} />
      </div>
      <Button className="col-span-2 sm:col-span-1 sm:w-fit" loading={pending} type="submit" variant="secondary">
        Zapisz godziny i uwagi
      </Button>
    </form>
  )
}

export function SubmitDay({ date, disabled }: { date: string; disabled: boolean }) {
  const { pending, run } = useAction()
  return (
    <Button className="w-full sm:w-auto" disabled={disabled} loading={pending} onClick={() => run(() => submitDay(date))} size="lg" variant="brand">
      Wyślij dzień do zatwierdzenia
    </Button>
  )
}

export function WithdrawDay({ date }: { date: string }) {
  const { pending, run } = useAction()
  return (
    <Button loading={pending} onClick={() => run(() => withdrawDay(date))} variant="secondary">
      Cofnij wysłanie i popraw
    </Button>
  )
}

/** Decyzja właściciela: zatwierdzenie albo odesłanie z krótkim wyjaśnieniem. */
export function ReviewDay({ dayId, missing, who }: { dayId: number; missing: number; who: string }) {
  const { pending, run } = useAction()
  const [returning, setReturning] = useState(false)
  const id = useId()
  if (returning) {
    return (
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          const comment = String(new FormData(event.currentTarget).get('comment') ?? '')
          run(() => returnDay(dayId, comment), () => setReturning(false))
        }}
      >
        <label className="field-label mb-0" htmlFor={`${id}-powod`}>
          Co trzeba poprawić
        </label>
        <textarea autoFocus className="field-input min-h-24" id={`${id}-powod`} maxLength={1000} minLength={3} name="comment" required rows={3} />
        <div className="flex flex-wrap gap-2">
          <Button loading={pending} type="submit">
            Odeślij do poprawy
          </Button>
          <Button disabled={pending} onClick={() => setReturning(false)} variant="secondary">
            Anuluj
          </Button>
        </div>
      </form>
    )
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button aria-label={`Zatwierdź: ${who}`} disabled={missing > 0} loading={pending} onClick={() => run(() => approveDay(dayId))} variant="brand">
        Zatwierdź
      </Button>
      <Button aria-label={`Do poprawy: ${who}`} disabled={pending} onClick={() => setReturning(true)} variant="secondary">
        Do poprawy
      </Button>
    </div>
  )
}

export function ExtraAmount({ dayId, extraId, amount, label }: { dayId: number; extraId: string; amount: number | null; label: string }) {
  const { pending, run } = useAction()
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const value = String(new FormData(event.currentTarget).get('amount') ?? '').replace(',', '.')
        run(() => setExtraAmount(dayId, extraId, value === '' ? Number.NaN : Number(value)))
      }}
    >
      <input
        aria-label={`Kwota w złotych: ${label}`}
        className="field-input min-h-11 w-28 py-2 text-right"
        defaultValue={amount === null ? '' : amount.toFixed(Number.isInteger(amount) ? 0 : 2).replace('.', ',')}
        inputMode="decimal"
        name="amount"
        placeholder="zł"
        required
      />
      <Button className="h-11" loading={pending} size="sm" type="submit" variant="secondary">
        Zapisz
      </Button>
    </form>
  )
}

/** Wybór dnia lub miesiąca: zmiana od razu otwiera właściwą stronę. */
export function DatePicker({ value, min, max, base, name, type, label }: { value: string; min?: string; max?: string; base: string; name: string; type: 'date' | 'month'; label: string }) {
  const router = useRouter()
  return (
    <input
      aria-label={label}
      className="field-input min-h-11 w-auto py-2"
      defaultValue={value}
      key={value}
      max={max}
      min={min}
      onChange={(event) => {
        if (event.target.value && event.target.validity.valid) router.push(`${base}?${name}=${event.target.value}`)
      }}
      type={type}
    />
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-panel)] border border-dashed border-line-strong px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-[46ch] text-ink-soft">{children}</div>}
    </div>
  )
}
