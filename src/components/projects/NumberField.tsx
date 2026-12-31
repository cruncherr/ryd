'use client'

import { useState } from 'react'

import { cn } from '@/lib/cn'

type Props = { label: string; value: number | null; onChange: (value: number | null) => void; min?: number; max?: number; decimals?: boolean; empty?: boolean; unit?: string; hideLabel?: boolean; className?: string; placeholder?: string; uncertain?: boolean }

const show = (value: number | null) => (value === null ? '' : String(value).replace('.', ','))

/** Pole liczby: zapisuje po wyjściu lub Enterze, przyjmuje przecinek i sam wraca do dozwolonego zakresu. */
export function NumberField({ label, value, onChange, min = 0, max = 100000, decimals = false, empty = false, unit = 'mm', hideLabel = false, className, placeholder, uncertain }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft === null) return
    setDraft(null)
    const clean = draft.replace(/[\s\u00a0]/g, '').replace(',', '.')
    if (clean === '') {
      if (empty && value !== null) onChange(null)
      return
    }
    const parsed = Number(clean)
    if (!Number.isFinite(parsed)) return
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
