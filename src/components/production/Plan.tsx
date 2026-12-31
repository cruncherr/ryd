'use client'

import { Copy, Trash2 } from 'lucide-react'
import { useId, useState, useTransition } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/Button'
import {
  addAbsence,
  addPeople,
  assignStage,
  finishStage,
  removeAbsence,
  reopenStage,
  resetEmployeePassword,
  setEmployeeActive,
  type AccountsResult,
  type NewAccount,
} from '@/lib/production/planActions'

import { useAction } from './Work'

type StageProps = { orderId: number; stageId: string; label: string }

export function FinishStage({ orderId, stageId, label, secondary }: StageProps & { secondary?: boolean }) {
  const { pending, run } = useAction()
  return (
    <Button aria-label={`Zrobione: ${label}`} className="h-11" loading={pending} onClick={() => run(() => finishStage(orderId, stageId))} size="sm" variant={secondary ? 'secondary' : 'brand'}>
      Zrobione
    </Button>
  )
}

export function ReopenStage({ orderId, stageId, label }: StageProps) {
  const { pending, run } = useAction()
  return (
    <button
      aria-label={`Cofnij: ${label}`}
      className="min-h-11 text-sm font-medium underline underline-offset-4 disabled:opacity-50"
      disabled={pending}
      onClick={() => run(() => reopenStage(orderId, stageId))}
      type="button"
    >
      Cofnij
    </button>
  )
}

export function AssignStage({ orderId, stageId, label, people, value, planned }: StageProps & { people: Array<{ id: number; name: string }>; value: number | null; planned: string | null }) {
  const { pending, run } = useAction()
  return (
    <select
      aria-label={`Kto robi: ${label}`}
      className="field-input min-h-11 w-auto max-w-48 py-2 text-sm"
      disabled={pending}
      onChange={(event) => run(() => assignStage(orderId, stageId, event.target.value ? Number(event.target.value) : null))}
      value={value ?? ''}
    >
      <option value="">{planned ? `${planned} (plan)` : 'Wybierz osobę'}</option>
      {people.map((person) => (
        <option key={person.id} value={person.id}>
          {person.name}
        </option>
      ))}
    </select>
  )
}

export function AbsenceForm({ people, today }: { people: Array<{ id: number; name: string }>; today: string }) {
  const { pending, run } = useAction()
  const id = useId()
  return (
    <form
      className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1.4fr_auto]"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const data = new FormData(form)
        run(
          () => addAbsence({ employee: Number(data.get('employee')), from: data.get('from'), to: data.get('to') || data.get('from'), kind: data.get('kind') }),
          () => form.reset(),
        )
      }}
    >
      <div>
        <label className="field-label" htmlFor={`${id}-kto`}>
          Kto
        </label>
        <select className="field-input" id={`${id}-kto`} name="employee" required>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor={`${id}-od`}>
          Od
        </label>
        <input className="field-input" defaultValue={today} id={`${id}-od`} name="from" required type="date" />
      </div>
      <div>
        <label className="field-label" htmlFor={`${id}-do`}>
          Do (włącznie)
        </label>
        <input className="field-input" id={`${id}-do`} name="to" type="date" />
      </div>
      <div>
        <label className="field-label" htmlFor={`${id}-rodzaj`}>
          Rodzaj
        </label>
        <select className="field-input" id={`${id}-rodzaj`} name="kind">
          <option value="leave">Urlop</option>
          <option value="other">Inna nieobecność</option>
        </select>
      </div>
      <Button loading={pending} type="submit" variant="brand">
        Dodaj
      </Button>
    </form>
  )
}

export function RemoveAbsence({ id, label }: { id: number; label: string }) {
  const { pending, run } = useAction()
  return (
    <button aria-label={`Usuń nieobecność: ${label}`} className="icon-btn" disabled={pending} onClick={() => run(() => removeAbsence(id))} type="button">
      <Trash2 aria-hidden="true" size={18} strokeWidth={1.6} />
    </button>
  )
}

/** Hasła widać tylko teraz: w bazie jest wyłącznie ich skrót. */
function Accounts({ accounts, address }: { accounts: NewAccount[]; address: string }) {
  const text = accounts.map(({ name, username, password }) => `${name}\nStrona: ${address}\nLogin: ${username}\nHasło: ${password}`).join('\n\n')
  return (
    <div className="rounded-[var(--radius-panel)] bg-notice p-5" role="status">
      <p className="font-medium">Zapisz te dane teraz. Haseł nie da się później odczytać.</p>
      <ul className="mt-4 divide-y divide-line-strong/40">
        {accounts.map((account) => (
          <li className="flex flex-wrap items-baseline gap-x-6 gap-y-1 py-2.5" key={account.username}>
            <span className="min-w-40 font-medium">{account.name}</span>
            <span>
              login <span className="font-medium">{account.username}</span>
            </span>
            <span>
              hasło <span className="tabular font-medium">{account.password}</span>
            </span>
          </li>
        ))}
      </ul>
      <Button
        className="mt-4"
        onClick={() =>
          navigator.clipboard.writeText(text).then(
            () => toast('Skopiowano.'),
            () => toast.error('Przeglądarka nie pozwoliła skopiować. Przepisz dane ręcznie.'),
          )
        }
        variant="secondary"
      >
        <Copy aria-hidden="true" size={17} strokeWidth={1.75} />
        Kopiuj wszystko
      </Button>
    </div>
  )
}

function useAccounts() {
  const [accounts, setAccounts] = useState<NewAccount[]>([])
  const [pending, start] = useTransition()
  const run = (action: () => Promise<AccountsResult>, after?: () => void) =>
    start(async () => {
      try {
        const result = await action()
        if (!result.ok) return void toast.error(result.message)
        setAccounts(result.accounts)
        after?.()
      } catch {
        toast.error('Nie udało się zapisać. Sprawdź internet i spróbuj ponownie.')
      }
    })
  return { accounts, pending, run }
}

export function AddPeople({ address }: { address: string }) {
  const { accounts, pending, run } = useAccounts()
  const id = useId()
  return (
    <div className="grid gap-5">
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          run(() => addPeople(String(new FormData(form).get('people') ?? '')), () => form.reset())
        }}
      >
        <label className="field-label mb-0" htmlFor={`${id}-lista`}>
          Imię: dział — jedna osoba w linii
        </label>
        <textarea className="field-input min-h-36" id={`${id}-lista`} maxLength={5000} name="people" placeholder={'Jan: stolarnia\nAnna: szycie\nMarek: wyklejarnia, tapicernia'} required rows={5} />
        <Button className="justify-self-start" loading={pending} type="submit" variant="brand">
          Załóż konta
        </Button>
      </form>
      {accounts.length > 0 && <Accounts accounts={accounts} address={address} />}
    </div>
  )
}

export function EmployeeAccount({ id, name, active, address }: { id: number; name: string; active: boolean; address: string }) {
  const { accounts, pending, run } = useAccounts()
  const status = useAction()
  const link = 'min-h-11 text-sm font-medium underline underline-offset-4 disabled:opacity-50'
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5">
        <button
          aria-label={`Nowe hasło: ${name}`}
          className={link}
          disabled={pending}
          onClick={() => {
            if (window.confirm(`Nowe hasło dla: ${name}? Stare przestanie działać.`)) run(() => resetEmployeePassword(id))
          }}
          type="button"
        >
          Nowe hasło
        </button>
        <button aria-label={`${active ? 'Wyłącz' : 'Włącz'} konto: ${name}`} className={link} disabled={status.pending} onClick={() => status.run(() => setEmployeeActive(id, !active))} type="button">
          {active ? 'Wyłącz konto' : 'Włącz konto'}
        </button>
      </div>
      {accounts.length > 0 && (
        <div className="basis-full">
          <Accounts accounts={accounts} address={address} />
        </div>
      )}
    </>
  )
}
