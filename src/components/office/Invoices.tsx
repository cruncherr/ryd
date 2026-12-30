'use client'

import { useState } from 'react'

import { useAction } from '@/components/production/Work'
import { Button } from '@/components/ui/Button'
import { discardInvoice, issueInvoice, saveKsefNumber, setInvoicePaid } from '@/lib/office/actions'

/** Wystawienie faktury do zamówienia. Bez numeru formularz pyta o niego (faktura na prośbę klienta). */
export function IssueInvoice({ orderNumber, today }: { orderNumber?: string; today: string }) {
  const { pending, run } = useAction()
  const [number, setNumber] = useState(orderNumber ?? '')
  const [saleDate, setSaleDate] = useState(today)
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        run(
          () => issueInvoice(number, saleDate),
          () => setNumber(orderNumber ?? ''),
        )
      }}
    >
      {!orderNumber && (
        <label>
          <span className="field-label">Numer zamówienia</span>
          <input autoCapitalize="characters" autoComplete="off" className="field-input w-44" onChange={(event) => setNumber(event.target.value)} placeholder="VEL-1001" required value={number} />
        </label>
      )}
      <label>
        <span className="field-label">Dzień dostawy lub zapłaty</span>
        <input className="field-input w-auto" max={today} onChange={(event) => setSaleDate(event.target.value)} required type="date" value={saleDate} />
      </label>
      <Button loading={pending} type="submit" variant={orderNumber ? 'brand' : 'secondary'}>
        Wystaw fakturę
      </Button>
    </form>
  )
}

export function KsefNumber({ invoiceId, number }: { invoiceId: number; number: string }) {
  const { pending, run } = useAction()
  const [value, setValue] = useState('')
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        run(() => saveKsefNumber(invoiceId, value))
      }}
    >
      <label className="min-w-0 flex-1 basis-72">
        <span className="field-label">Numer z KSeF</span>
        <input aria-label={`Numer z KSeF dla faktury ${number}`} autoComplete="off" className="field-input" maxLength={40} onChange={(event) => setValue(event.target.value)} required spellCheck={false} value={value} />
      </label>
      <Button loading={pending} type="submit" variant="secondary">
        Zapisz numer
      </Button>
    </form>
  )
}

export function PaidButton({ invoiceId, number, paid = true }: { invoiceId: number; number: string; paid?: boolean }) {
  const { pending, run } = useAction()
  return (
    <Button aria-label={`${paid ? 'Zapłacona' : 'Cofnij zapłatę'}: ${number}`} className="h-11" loading={pending} onClick={() => run(() => setInvoicePaid(invoiceId, paid))} size="sm" variant="secondary">
      {paid ? 'Zapłacona' : 'Cofnij zapłatę'}
    </Button>
  )
}

export function DiscardButton({ invoiceId, number }: { invoiceId: number; number: string }) {
  const { pending, run } = useAction()
  return (
    <Button
      className="h-11"
      loading={pending}
      onClick={() => {
        if (window.confirm(`Wycofać fakturę ${number}? Zrób to tylko wtedy, gdy nie trafiła jeszcze do klienta ani do KSeF.`)) run(() => discardInvoice(invoiceId))
      }}
      size="sm"
      variant="secondary"
    >
      Wycofaj
    </Button>
  )
}
