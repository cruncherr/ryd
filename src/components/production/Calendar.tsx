'use client'

import { Copy } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/Button'
import { createKey, setDueDate } from '@/lib/production/ownerActions'

import { useAction } from './Work'

export function DueDate({ orderId, value, estimated, label }: { orderId: number; value: string; estimated: boolean; label: string }) {
  const { pending, run } = useAction()
  const [draft, setDraft] = useState(value)
  const changed = draft !== value && draft !== ''
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        run(() => setDueDate(orderId, draft))
      }}
    >
      <input aria-label={`Dzień wysyłki: ${label}`} className="field-input min-h-11 w-auto py-2" onChange={(event) => setDraft(event.target.value)} required type="date" value={draft} />
      {changed && (
        <Button className="h-11" loading={pending} size="sm" type="submit" variant="brand">
          Zapisz termin
        </Button>
      )}
      {!estimated && !changed && (
        <Button className="h-11" loading={pending} onClick={() => run(() => setDueDate(orderId, ''))} size="sm" variant="secondary">
          Wróć do wyliczonego
        </Button>
      )}
    </form>
  )
}

/** Tajny adres lub klucz: utworzenie, skopiowanie, wymiana na nowy. */
export function SecretBox({ name, value, createLabel, copyLabel }: { name: 'calendarKey' | 'reportKey'; value: string | null; createLabel: string; copyLabel: string }) {
  const { pending, run } = useAction()
  if (!value) {
    return (
      <Button loading={pending} onClick={() => run(() => createKey(name))} variant="secondary">
        {createLabel}
      </Button>
    )
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        onClick={() =>
          navigator.clipboard.writeText(value).then(
            () => toast('Skopiowano.'),
            () => toast.error('Przeglądarka nie pozwoliła skopiować. Spróbuj ponownie.'),
          )
        }
        variant="brand"
      >
        <Copy aria-hidden="true" size={17} strokeWidth={1.75} />
        {copyLabel}
      </Button>
      <Button
        loading={pending}
        onClick={() => {
          if (window.confirm('Poprzedni przestanie działać wszędzie, gdzie był użyty. Utworzyć nowy?')) run(() => createKey(name))
        }}
        variant="secondary"
      >
        Utwórz nowy
      </Button>
    </div>
  )
}
