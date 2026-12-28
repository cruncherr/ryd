'use client'

import { Tag, X } from 'lucide-react'
import { useState, useTransition } from 'react'

import { checkDiscountCode } from '@/lib/cart/actions'
import type { CodeOutcome, DiscountCodeRule } from '@/lib/cart/discounts'
import { formatPLN } from '@/lib/money'

type Props = {
  rule: DiscountCodeRule | null
  outcome: CodeOutcome
  onChange: (rule: DiscountCodeRule | null) => void
}

const outcomeText = (outcome: CodeOutcome, rule: DiscountCodeRule): string | null => {
  if (outcome === 'below-minimum') return `Kod zadziała przy zakupach od ${formatPLN(rule.minSubtotal)}.`
  if (outcome === 'nothing-eligible') return 'Kod nie obejmuje produktów w promocji.'
  if (outcome === 'other-is-better') return 'Rabaty się nie sumują — naliczyliśmy korzystniejszy: na kolejne produkty.'
  return null
}

/** Pole na kod rabatowy w podsumowaniu zamówienia; schowane, żeby nie zachęcało do szukania kodów w sieci. */
export function DiscountCodeField({ rule, outcome, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const apply = () => {
    if (isPending || value.trim() === '') return
    setError(null)
    startTransition(async () => {
      try {
        const result = await checkDiscountCode(value)
        if (result.ok) {
          onChange(result.rule)
          setOpen(false)
          setValue('')
        } else setError(result.message)
      } catch {
        setError('Nie udało się połączyć ze sklepem. Spróbuj ponownie.')
      }
    })
  }

  if (rule) {
    const note = outcomeText(outcome, rule)
    return (
      <div className="mt-4 text-sm">
        <p className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2 font-medium">
            <Tag aria-hidden="true" className="shrink-0" size={15} strokeWidth={1.75} />
            <span className="truncate">Kod {rule.code}</span>
          </span>
          <button aria-label={`Usuń kod ${rule.code}`} className="icon-btn -my-2 -mr-2 size-9" onClick={() => onChange(null)} type="button">
            <X aria-hidden="true" size={16} strokeWidth={1.75} />
          </button>
        </p>
        {note && <p className="mt-1 text-ink-soft">{note}</p>}
      </div>
    )
  }

  if (!open) {
    return (
      <button className="link-line mt-4 text-sm text-ink-soft" onClick={() => setOpen(true)} type="button">
        Mam kod rabatowy
      </button>
    )
  }

  return (
    <div className="mt-4">
      <label className="field-label" htmlFor="kod-rabatowy">
        Kod rabatowy
      </label>
      <div className="flex gap-2">
        <input
          aria-describedby={error ? 'kod-rabatowy-blad' : undefined}
          aria-invalid={error ? true : undefined}
          autoCapitalize="characters"
          autoComplete="off"
          autoFocus
          className="field-input min-w-0 flex-1 uppercase"
          id="kod-rabatowy"
          maxLength={24}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            // Enter w tym polu sprawdza kod — nie może przypadkiem złożyć zamówienia.
            if (event.key !== 'Enter') return
            event.preventDefault()
            apply()
          }}
          spellCheck={false}
          type="text"
          value={value}
        />
        <button className="btn h-12 shrink-0 border border-line-strong px-5 text-sm disabled:opacity-50" disabled={isPending || value.trim() === ''} onClick={apply} type="button">
          {isPending ? 'Sprawdzam…' : 'Zastosuj'}
        </button>
      </div>
      {error && (
        <p className="field-message text-danger" id="kod-rabatowy-blad" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
