'use client'

import { ArrowLeft, Check, Printer } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import { buttonClass } from '@/components/ui/Button'
import { FieldError, TextArea, TextField } from '@/components/ui/Field'
import { cn } from '@/lib/cn'
import { LEGAL_SLUGS } from '@/lib/constants'
import { validateWithdrawal, WHOLE_ORDER, WITHDRAWAL_FIELD_ORDER, type WithdrawalErrors } from '@/lib/validation'
import { submitWithdrawal, type WithdrawalReceipt } from '@/lib/withdrawal/actions'

export type WithdrawalOrder = {
  token: string
  orderNumber: string
  name: string
  email: string
  /** Pozycje zamówienia opisane słowami, w kolejności z zamówienia; meble szyte na zamówienie nie podlegają zwrotowi. */
  items: Array<{ label: string; returnable: boolean }>
}

type Step = 'form' | 'review' | 'done'

const dateFormat = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'long', timeStyle: 'medium', timeZone: 'Europe/Warsaw' })

function Summary({ rows }: { rows: Array<[string, string]> }) {
  return (
    <dl className="divide-y divide-line border-y border-line">
      {rows
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div className="grid gap-1 py-4 sm:grid-cols-[13rem_1fr] sm:gap-6" key={label}>
            <dt className="text-sm text-ink-soft">{label}</dt>
            <dd className="font-medium break-words whitespace-pre-line">{value}</dd>
          </div>
        ))}
    </dl>
  )
}

/**
 * Odstąpienie od umowy w dwóch krokach: dane potrzebne do rozpoznania zamówienia, a potem podsumowanie
 * z wyraźnym przyciskiem potwierdzenia. Nie pytamy o powód i nie wymagamy logowania.
 */
export function WithdrawalForm({ order }: { order: WithdrawalOrder | null }) {
  const [step, setStep] = useState<Step>('form')
  const [name, setName] = useState(order?.name ?? '')
  const [orderNumber, setOrderNumber] = useState(order?.orderNumber ?? '')
  const [email, setEmail] = useState(order?.email ?? '')
  const [picked, setPicked] = useState<number[]>(() => (order ? order.items.flatMap((item, index) => (item.returnable ? [index] : [])) : []))
  const [scope, setScope] = useState<'all' | 'part'>('all')
  const [part, setPart] = useState('')
  const [note, setNote] = useState('')
  const [website, setWebsite] = useState('')
  const [errors, setErrors] = useState<WithdrawalErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [receipt, setReceipt] = useState<WithdrawalReceipt | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const firstRender = useRef(true)

  // Po zmianie kroku kursor (i czytnik ekranu) trafia na nagłówek nowego kroku.
  useEffect(() => {
    if (firstRender.current) firstRender.current = false
    else heading.current?.focus()
  }, [step])

  const chosen = order ? order.items.filter((_, index) => picked.includes(index)).map((item) => item.label) : []
  const items = order
    ? chosen.length === order.items.length
      ? `${WHOLE_ORDER}:\n${chosen.map((item) => `• ${item}`).join('\n')}`
      : chosen.map((item) => `• ${item}`).join('\n')
    : scope === 'all'
      ? WHOLE_ORDER
      : part

  const focusFirst = (found: WithdrawalErrors) => {
    const first = WITHDRAWAL_FIELD_ORDER.find((field) => found[field])
    if (first) requestAnimationFrame(() => document.getElementById(`pole-odstapienie-${first}`)?.focus())
  }

  const goToReview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const found = validateWithdrawal({ name, orderNumber, email, items, note }).errors
    if (order && chosen.length > 0) delete found.items
    setErrors(found)
    setMessage(null)
    if (Object.keys(found).length > 0) focusFirst(found)
    else setStep('review')
  }

  const confirm = async () => {
    if (sending) return
    setSending(true)
    setMessage(null)
    const result = await submitWithdrawal({
      token: order?.token,
      itemIndexes: order ? picked : undefined,
      website,
      form: { name, orderNumber, email, items, note },
    }).catch(() => null)
    setSending(false)
    if (result?.ok) {
      setReceipt(result.receipt)
      setStep('done')
      return
    }
    setMessage(result && !result.ok ? result.message : 'Nie udało się wysłać oświadczenia. Sprawdź połączenie i spróbuj ponownie.')
    if (result && !result.ok && result.fieldErrors) {
      setErrors(result.fieldErrors)
      setStep('form')
      focusFirst(result.fieldErrors)
    }
  }

  if (step === 'done' && receipt) {
    return (
      <section aria-labelledby="odstapienie-krok">
        <p className="flex items-center gap-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-success text-white">
            <Check aria-hidden="true" size={16} strokeWidth={2.25} />
          </span>
          <span className="text-sm text-ink-soft">Oświadczenie złożone {dateFormat.format(new Date(receipt.submittedAt))}</span>
        </p>
        <h2 className="display-3 mt-4 outline-none" id="odstapienie-krok" ref={heading} tabIndex={-1}>
          Przyjęliśmy Twoje oświadczenie
        </h2>
        <p className="mt-4 text-ink-soft">
          Potwierdzenie z tą samą treścią wysyłamy na adres <strong className="font-medium text-ink">{receipt.email}</strong>. Zachowaj je.
        </p>
        <div className="mt-8">
          <Summary
            rows={[
              ['Numer zamówienia', receipt.orderNumber],
              ['Imię i nazwisko', receipt.name],
              ['Czego dotyczy', receipt.items],
              ['Uwagi', receipt.note ?? ''],
            ]}
          />
        </div>
        {!order && (
          <p className="mt-5 text-[0.9375rem] text-ink-soft">
            Prawo odstąpienia nie obejmuje mebli szytych na zamówienie w tkaninie z próbnika. Jeśli oświadczenie dotyczy takiego mebla, odpiszemy osobno.
          </p>
        )}
        <h3 className="display-4 mt-10">Co dalej</h3>
        <ol className="mt-4 grid list-decimal gap-3 pl-5 text-ink-soft marker:text-ink-faint">
          <li>Odeślij mebel lub przekaż go nam w ciągu 14 dni. Pomożemy zorganizować transport. Jeśli jeszcze go nie masz, nie musisz nic robić.</li>
          <li>Pieniądze zwrócimy w ciągu 14 dni od dziś. Możemy poczekać, aż mebel do nas wróci albo potwierdzisz jego nadanie.</li>
        </ol>
        <div className="no-print mt-8 flex flex-wrap gap-3">
          <button className={buttonClass({ variant: 'secondary' })} onClick={() => window.print()} type="button">
            <Printer aria-hidden="true" size={18} strokeWidth={1.5} />
            Wydrukuj potwierdzenie
          </button>
          <Link className={buttonClass({ variant: 'secondary' })} href={`/${LEGAL_SLUGS.returns}`}>
            Zasady zwrotów
          </Link>
        </div>
      </section>
    )
  }

  if (step === 'review') {
    return (
      <section aria-labelledby="odstapienie-krok">
        <p className="eyebrow">Krok 2 z 2</p>
        <h2 className="display-3 mt-3 outline-none" id="odstapienie-krok" ref={heading} tabIndex={-1}>
          Sprawdź i potwierdź
        </h2>
        <p className="mt-4 text-ink-soft">Odstępuję od umowy sprzedaży zawartej na odległość, której dotyczą te dane:</p>
        <div className="mt-6">
          <Summary
            rows={[
              ['Numer zamówienia', orderNumber.trim()],
              ['Imię i nazwisko', name.trim()],
              ['Potwierdzenie na adres', email.trim()],
              ['Czego dotyczy', items],
              ['Uwagi', note.trim()],
            ]}
          />
        </div>
        {message && (
          <p className="mt-5 text-sm text-danger" role="alert">
            {message}
          </p>
        )}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button className={buttonClass({ size: 'lg', variant: 'brand' })} disabled={sending} onClick={confirm} type="button">
            {sending ? 'Wysyłam…' : 'Potwierdź odstąpienie'}
          </button>
          <button className={buttonClass({ size: 'lg', variant: 'secondary' })} disabled={sending} onClick={() => setStep('form')} type="button">
            <ArrowLeft aria-hidden="true" size={18} strokeWidth={1.5} />
            Popraw dane
          </button>
        </div>
      </section>
    )
  }

  const toggle = (index: number) => setPicked((current) => (current.includes(index) ? current.filter((item) => item !== index) : [...current, index]))

  return (
    <form aria-labelledby="odstapienie-krok" className="grid gap-6" noValidate onSubmit={goToReview}>
      <div>
        <p className="eyebrow">Krok 1 z 2</p>
        <h2 className="display-3 mt-3 outline-none" id="odstapienie-krok" ref={heading} tabIndex={-1}>
          Którego zamówienia dotyczy?
        </h2>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          autoComplete="name"
          error={errors.name}
          label="Imię i nazwisko"
          name="odstapienie-name"
          onChange={(event) => setName(event.target.value)}
          value={name}
        />
        <TextField
          error={errors.orderNumber}
          label="Numer zamówienia"
          name="odstapienie-orderNumber"
          onChange={(event) => setOrderNumber(event.target.value)}
          placeholder="np. VEL-1001"
          readOnly={Boolean(order)}
          value={orderNumber}
        />
      </div>
      <TextField
        autoComplete="email"
        error={errors.email}
        hint="Wyślemy na niego potwierdzenie. Najlepiej ten sam, co w zamówieniu."
        inputMode="email"
        label="E-mail"
        name="odstapienie-email"
        onChange={(event) => setEmail(event.target.value)}
        type="email"
        value={email}
      />

      <fieldset id="pole-odstapienie-items" tabIndex={-1}>
        <legend className="field-label">Od czego odstępujesz?</legend>
        <div className="mt-1 grid gap-2">
          {order
            ? order.items.map((item, index) => (
                <label
                  className={cn(
                    'flex min-h-12 items-start gap-3 rounded-[var(--radius-field)] border border-line-strong px-4 py-3',
                    item.returnable ? 'cursor-pointer bg-surface' : 'bg-stage/60',
                  )}
                  key={index}
                >
                  <input
                    checked={picked.includes(index)}
                    className="mt-1 size-4 accent-ink"
                    disabled={!item.returnable}
                    onChange={() => toggle(index)}
                    type="checkbox"
                  />
                  <span className="text-[0.9375rem]">
                    {item.label}
                    {!item.returnable && (
                      <span className="mt-0.5 block text-sm text-ink-soft">
                        Szyte na zamówienie w tkaninie z próbnika — bez prawa odstąpienia. Uważasz, że to pomyłka? Napisz w uwagach.
                      </span>
                    )}
                  </span>
                </label>
              ))
            : (
                [
                  ['all', 'Całe zamówienie'],
                  ['part', 'Tylko część produktów'],
                ] as const
              ).map(([value, label]) => (
                <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--radius-field)] border border-line-strong bg-surface px-4 py-3" key={value}>
                  <input checked={scope === value} className="size-4 accent-ink" name="zakres" onChange={() => setScope(value)} type="radio" value={value} />
                  <span className="text-[0.9375rem]">{label}</span>
                </label>
              ))}
        </div>
        {!order && scope === 'part' && (
          <TextArea
            className="mt-4"
            label="Które produkty?"
            name="odstapienie-czesc"
            onChange={(event) => setPart(event.target.value)}
            placeholder="np. Sofa Visby, 1 sztuka"
            rows={2}
            value={part}
          />
        )}
        <FieldError id="pole-odstapienie-items-blad" message={errors.items} />
      </fieldset>

      <TextArea
        error={errors.note}
        hint="Nie musisz podawać powodu. Możesz napisać np., kiedy najlepiej odebrać mebel."
        label="Uwagi"
        name="odstapienie-note"
        onChange={(event) => setNote(event.target.value)}
        optional
        rows={3}
        value={note}
      />
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="odstapienie-www">Strona internetowa</label>
        <input autoComplete="off" id="odstapienie-www" onChange={(event) => setWebsite(event.target.value)} tabIndex={-1} value={website} />
      </div>
      {message && (
        <p className="text-sm text-danger" role="alert">
          {message}
        </p>
      )}
      <div>
        <button className={buttonClass({ size: 'lg' })} type="submit">
          Dalej
        </button>
      </div>
    </form>
  )
}
