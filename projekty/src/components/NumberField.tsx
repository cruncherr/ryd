import { useState } from 'react'

import { cn } from '@/lib/cn'
import { typed } from '@/lib/formula'

type Props = { /** Zmiana względna (np. „+20”) dla kilku rzeczy naraz, każda liczona od swojej wartości. */ each?: (change: (value: number) => number) => void; label: string; value: number | null; onChange: (value: number | null) => void; min?: number; max?: number; decimals?: boolean; empty?: boolean; unit?: string; hideLabel?: boolean; className?: string; placeholder?: string; uncertain?: boolean }

const show = (value: number | null) => (value === null ? '' : String(value).replace('.', ','))

/** Pole liczby: zapisuje po wyjściu lub Enterze, liczy działania („600/2”), a „+200” i „-123” zmieniają obecną wartość. Wynik trzyma się dozwolonego zakresu. */
export function NumberField({ each, label, value, onChange, min = 0, max = 100000, decimals = false, empty = false, unit = 'mm', hideLabel = false, className, placeholder, uncertain }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft === null) return
    setDraft(null)
    if (draft.trim() === '') {
      if (empty && value !== null) onChange(null)
      return
    }
    if (each && /^\s*[-+−–]/.test(draft)) {
      const shift = typed(draft, 0)
      if (shift !== null) each((own) => own + shift)
      return
    }
    const parsed = typed(draft, value)
    if (parsed === null) return
    const rounded = decimals ? Math.round(parsed * 100) / 100 : Math.round(parsed)
    const next = Math.min(max, Math.max(min, rounded))
    if (next !== value) onChange(next)
  }
  return (
    <label className={cn('block min-w-0', className)}>
      <span className={hideLabel ? 'sr-only' : 'mb-1 block text-[0.8125rem] font-medium'}>
        {label}
        {unit && <span className="font-normal text-ink-soft"> ({unit})</span>}
      </span>
      <input
        autoComplete="off"
        className={cn('field-input tabular min-h-11 px-3 py-2', uncertain && 'bg-notice')}
        inputMode={decimals ? 'decimal' : 'numeric'}
        onBlur={commit}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={(event) => event.target.select()}
        onKeyDown={(event) => event.key === 'Enter' && commit()}
        placeholder={placeholder}
        value={draft ?? show(value)}
      />
    </label>
  )
}
