'use client'

import { Search } from 'lucide-react'
import { useId, useState, useTransition, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'

import { useAction } from '@/components/production/Work'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { formatAccount } from '@/lib/office/account'
import { acceptPage, findCompany, keepExample, openShop, pauseShop, saveCompany, saveMailbox, type CompanyForm as Values } from '@/lib/office/launchActions'

type Text = { label: string; hint?: string; className?: string; placeholder?: string; inputMode?: 'numeric' | 'tel' | 'email'; type?: string; autoComplete?: string }

function Field({ id, label, hint, className, children }: { id: string; label: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn('min-w-0', className)}>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && (
        <p className="mt-1.5 text-sm text-ink-soft" id={`${id}-opis`}>
          {hint}
        </p>
      )}
    </div>
  )
}

export function CompanyForm({ initial, vatOptions }: { initial: Values; vatOptions: ReadonlyArray<{ value: string; label: string }> }) {
  const { pending, run } = useAction()
  const [searching, search] = useTransition()
  const [values, setValues] = useState(initial)
  const [accounts, setAccounts] = useState<string[]>([])
  const prefix = useId()
  const set = (name: keyof Values, value: string) => setValues((current) => ({ ...current, [name]: value }))

  const find = () =>
    search(async () => {
      try {
        const result = await findCompany(values.nip)
        if (!result.ok) return void toast.error(result.message)
        const { accounts: found, ...data } = result.data
        setAccounts(found.length > 1 ? found : [])
        setValues((current) => ({
          ...current,
          ...Object.fromEntries(Object.entries(data).filter(([, value]) => value !== '')),
          bankAccount: current.bankAccount || (found.length === 1 ? formatAccount(found[0]) : ''),
        }))
        toast('Dane pobrane. Sprawdź je i zapisz.')
      } catch {
        toast.error('Nie udało się sprawdzić numeru. Sprawdź internet i spróbuj ponownie.')
      }
    })

  const text = (name: Exclude<keyof Values, 'vat'>, { label, hint, className, ...input }: Text) => (
    <Field className={className} hint={hint} id={`${prefix}${name}`} label={label}>
      <input {...input} aria-describedby={hint ? `${prefix}${name}-opis` : undefined} className="field-input" id={`${prefix}${name}`} onChange={(event) => set(name, event.target.value)} value={values[name]} />
    </Field>
  )

  return (
    <form
      aria-label="Dane firmy"
      className="grid max-w-2xl gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        run(() => saveCompany(values))
      }}
    >
      <div>
        <div className="flex flex-wrap items-end gap-3">
          {text('nip', { label: 'NIP', className: 'w-full sm:w-64', inputMode: 'numeric', autoComplete: 'off' })}
          <Button disabled={values.nip.replace(/\D/g, '').length !== 10} loading={searching} onClick={find} size="lg" variant="secondary">
            {!searching && <Search aria-hidden="true" size={17} strokeWidth={1.75} />}
            Pobierz dane
          </Button>
        </div>
        <p className="mt-1.5 text-sm text-ink-soft">Nazwę, adres i rachunek wypełni wykaz podatników VAT Ministerstwa Finansów. Wysyłamy tam tylko NIP.</p>
      </div>
      {text('legalName', { label: 'Pełna nazwa firmy', hint: 'Tak jak w CEIDG albo KRS. Przy działalności jednoosobowej z imieniem i nazwiskiem.' })}
      <div className="grid gap-5 sm:grid-cols-6">
        {text('street', { label: 'Ulica i numer', className: 'sm:col-span-6' })}
        {text('postalCode', { label: 'Kod pocztowy', className: 'sm:col-span-2', inputMode: 'numeric' })}
        {text('city', { label: 'Miejscowość', className: 'sm:col-span-4' })}
        {text('regon', { label: 'REGON', className: 'sm:col-span-2', inputMode: 'numeric' })}
        {text('registry', { label: 'Rejestr', className: 'sm:col-span-4', placeholder: 'CEIDG albo KRS i sąd' })}
      </div>
      <Field hint="Od tego zależą faktury ze sklepu. Jeśli nie masz pewności, zapytaj księgowość." id={`${prefix}vat`} label="VAT">
        <select aria-describedby={`${prefix}vat-opis`} className="field-input" id={`${prefix}vat`} onChange={(event) => set('vat', event.target.value)} value={values.vat}>
          <option value="">Wybierz</option>
          {vatOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        {text('email', { label: 'E-mail dla klientów', type: 'email', inputMode: 'email' })}
        {text('phone', { label: 'Telefon dla klientów', type: 'tel', inputMode: 'tel' })}
      </div>
      <div>
        {text('bankAccount', { label: 'Rachunek do wpłat', hint: 'Klienci dostaną go w potwierdzeniu zamówienia.', inputMode: 'numeric', autoComplete: 'off' })}
        {accounts.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-sm text-ink-soft">Rachunki z wykazu:</span>
            {accounts.map((account) => (
              <Button className="tabular" key={account} onClick={() => set('bankAccount', formatAccount(account))} size="sm" variant="secondary">
                {formatAccount(account)}
              </Button>
            ))}
          </div>
        )}
      </div>
      {text('notificationEmail', { label: 'Gdzie wysyłać nowe zamówienia', hint: 'Puste pole oznacza ten sam adres, który widzą klienci.', type: 'email', inputMode: 'email' })}
      <Button className="justify-self-start" loading={pending} type="submit" variant="brand">
        Zapisz dane firmy
      </Button>
    </form>
  )
}

export function MailboxForm({ current, servers }: { current: string | null; servers: Record<string, string> }) {
  const { pending, run } = useAction()
  const [editing, setEditing] = useState(!current)
  const [address, setAddress] = useState('')
  const [password, setPassword] = useState('')
  const [host, setHost] = useState('')
  const [port, setPort] = useState('465')
  const prefix = useId()

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <p>
          Sklep wysyła wiadomości z adresu <span className="font-medium break-all">{current}</span>.
        </p>
        <Button onClick={() => setEditing(true)} size="sm" variant="secondary">
          Zmień skrzynkę
        </Button>
      </div>
    )
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    run(
      () => saveMailbox({ address, password, host, port: Number(port) }),
      () => {
        setPassword('')
        setEditing(false)
      },
    )
  }
  return (
    <form aria-label="Poczta sklepu" className="grid max-w-2xl gap-5" onSubmit={submit}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={`${prefix}adres`} label="Adres skrzynki">
          <input
            autoComplete="off"
            className="field-input"
            id={`${prefix}adres`}
            onBlur={() => setHost((value) => value || servers[address.split('@')[1]?.trim().toLowerCase() ?? ''] || '')}
            onChange={(event) => setAddress(event.target.value)}
            required
            type="email"
            value={address}
          />
        </Field>
        <Field id={`${prefix}haslo`} label="Hasło do skrzynki">
          <input autoComplete="new-password" className="field-input" id={`${prefix}haslo`} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-6">
        <Field className="sm:col-span-4" hint="Przy własnej domenie podaje go firma, u której masz pocztę." id={`${prefix}serwer`} label="Serwer poczty wychodzącej (SMTP)">
          <input aria-describedby={`${prefix}serwer-opis`} autoCapitalize="none" autoComplete="off" className="field-input" id={`${prefix}serwer`} onChange={(event) => setHost(event.target.value)} required value={host} />
        </Field>
        <Field className="sm:col-span-2" id={`${prefix}port`} label="Port">
          <select className="field-input" id={`${prefix}port`} onChange={(event) => setPort(event.target.value)} value={port}>
            <option value="465">465</option>
            <option value="587">587</option>
          </select>
        </Field>
      </div>
      <p className="max-w-[62ch] text-sm text-ink-soft">Najpierw wyślemy próbną wiadomość. Skrzynkę zapiszemy tylko wtedy, gdy dojdzie. Hasło przechowujemy zaszyfrowane.</p>
      <Button className="justify-self-start" loading={pending} type="submit" variant="brand">
        Sprawdź i zapisz
      </Button>
    </form>
  )
}

export function AcceptPage({ id, title }: { id: number; title: string }) {
  const { pending, run } = useAction()
  return (
    <Button aria-label={`Akceptuję: ${title}`} loading={pending} onClick={() => run(() => acceptPage(id))} size="sm" variant="brand">
      Akceptuję
    </Button>
  )
}

export function KeepExample({ id, title }: { id: number; title: string }) {
  const { pending, run } = useAction()
  return (
    <Button aria-label={`Robimy ten mebel: ${title}`} className="w-full" loading={pending} onClick={() => run(() => keepExample(id))} size="sm" variant="secondary">
      Robimy ten mebel
    </Button>
  )
}

export function LaunchButton({ live, ready, examples }: { live: boolean; ready: boolean; examples: number }) {
  const { pending, run } = useAction()
  const [asking, setAsking] = useState(false)
  const act = () => run(live ? pauseShop : openShop, () => setAsking(false))
  if (!asking) {
    return (
      <Button disabled={!live && !ready} onClick={() => setAsking(true)} size="lg" variant={live ? 'secondary' : 'brand'}>
        {live ? 'Wstrzymaj sprzedaż' : 'Uruchom sklep'}
      </Button>
    )
  }
  return (
    <div className="max-w-2xl rounded-[var(--radius-panel)] bg-notice p-5" role="status">
      <p>
        {live
          ? 'Nowe zamówienia będą tylko testowe, a wyszukiwarki przestaną pokazywać sklep. Wstrzymać?'
          : `Od tej chwili każde zamówienie jest prawdziwe.${examples > 0 ? ` Meble przykładowe (${examples}) znikną ze sklepu, ale zostaną w panelu.` : ''} Uruchomić?`}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button loading={pending} onClick={act} variant="brand">
          {live ? 'Tak, wstrzymaj' : 'Tak, uruchom'}
        </Button>
        <Button disabled={pending} onClick={() => setAsking(false)} variant="secondary">
          Jeszcze nie
        </Button>
      </div>
    </div>
  )
}
