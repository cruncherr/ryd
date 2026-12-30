'use client'

import { X } from 'lucide-react'
import { useState } from 'react'

import { useAction } from '@/components/production/Work'
import { Button } from '@/components/ui/Button'
import { addAdjustment, markPaid, removeAdjustment, undoPaid } from '@/lib/office/actions'
import { formatPLN } from '@/lib/money'

type Kind = { value: string; label: string }

/** „1 250,50” i „1250.5” znaczą to samo. */
export const parseAmount = (value: string): number => Number(value.replace(/[\s\u00a0]/g, '').replace(',', '.'))

export function AddAdjustment({ employeeId, month, kinds, name }: { employeeId: number; month: string; kinds: Kind[]; name: string }) {
  const { pending, run } = useAction()
  const [kind, setKind] = useState(kinds[0]?.value ?? '')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  return (
    <form
      className="grid gap-3 pt-1 pb-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,1.4fr)_auto] sm:items-end"
      onSubmit={(event) => {
        event.preventDefault()
        run(
          () => addAdjustment(employeeId, month, { kind, amount: parseAmount(amount), note }),
          () => {
            setAmount('')
            setNote('')
          },
        )
      }}
    >
      <label>
        <span className="field-label">Rodzaj</span>
        <select aria-label={`Rodzaj dodatku lub potrącenia: ${name}`} className="field-input" onChange={(event) => setKind(event.target.value)} value={kind}>
          {kinds.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="field-label">Kwota (zł)</span>
        <input autoComplete="off" className="field-input tabular" inputMode="decimal" onChange={(event) => setAmount(event.target.value)} required value={amount} />
      </label>
      <label>
        <span className="field-label">Opis (nieobowiązkowy)</span>
        <input autoComplete="off" className="field-input" maxLength={200} onChange={(event) => setNote(event.target.value)} value={note} />
      </label>
      <Button loading={pending} type="submit" variant="secondary">
        Dodaj
      </Button>
    </form>
  )
}

export function RemoveAdjustment({ payoutId, rowId, label }: { payoutId: number; rowId: string; label: string }) {
  const { pending, run } = useAction()
  return (
    <button aria-label={`Usuń: ${label}`} className="icon-btn -mr-3" disabled={pending} onClick={() => run(() => removeAdjustment(payoutId, rowId))} title="Usuń" type="button">
      <X aria-hidden="true" size={17} strokeWidth={1.75} />
    </button>
  )
}

export function PayButton({ employeeId, month, total, name, waiting }: { employeeId: number; month: string; total: number; name: string; waiting: number }) {
  const { pending, run } = useAction()
  const question = [
    `Czy przelew ${formatPLN(total)} dla: ${name} jest już wysłany?`,
    waiting > 0 ? `Uwaga: ${waiting} dni pracy nie jest zatwierdzonych i nie wchodzi do tej kwoty.` : '',
    'Po zapisaniu dni objęte wypłatą zostaną zamknięte.',
  ]
  return (
    <Button
      loading={pending}
      onClick={() => {
        if (window.confirm(question.filter(Boolean).join('\n\n'))) run(() => markPaid(employeeId, month, total))
      }}
      variant="brand"
    >
      Zapisz jako wypłacone
    </Button>
  )
}

export function UndoButton({ payoutId, name }: { payoutId: number; name: string }) {
  const { pending, run } = useAction()
  return (
    <Button
      loading={pending}
      onClick={() => {
        if (window.confirm(`Cofnąć zapis wypłaty dla: ${name}? Pieniędzy to nie cofa, zmienia się tylko zapis.`)) run(() => undoPaid(payoutId))
      }}
      size="sm"
      variant="secondary"
    >
      Cofnij zapis
    </Button>
  )
}
