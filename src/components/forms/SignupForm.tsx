'use client'

import { Check } from 'lucide-react'
import Link from 'next/link'
import { useId, useState, type FormEvent } from 'react'

import { buttonClass } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { LEGAL_SLUGS } from '@/lib/constants'
import { subscribe } from '@/lib/signup/actions'
import { NEWSLETTER_CONSENT, SIGNUP_FIELD_ORDER, type SignupErrors } from '@/lib/validation'

type Props = {
  /** Produkt, o którego dostępności powiadomić; bez niego — zapis do newslettera. */
  productId?: number
  submitLabel?: string
  successText?: string
  /** `dark`: na pasie w kolorze marki. */
  tone?: 'light' | 'dark'
  className?: string
  /** Dodatkowe, dobrowolne pole na telefon. */
  withPhone?: boolean
}

type Values = { name: string; email: string; phone: string }

/** Zapis do newslettera albo prośba o powiadomienie o dostępności — imię, e-mail i (dobrowolnie) telefon. */
export function SignupForm({
  productId,
  submitLabel = 'Zapisz mnie',
  successText = 'Dziękujemy! Zapisaliśmy Twój adres.',
  tone = 'light',
  className,
  withPhone = false,
}: Props) {
  const uid = useId()
  const [values, setValues] = useState<Values>({ name: '', email: '', phone: '' })
  const [consent, setConsent] = useState(false)
  const [website, setWebsite] = useState('')
  const [errors, setErrors] = useState<SignupErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle')
  const dark = tone === 'dark'

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (status === 'sending') return
    setStatus('sending')
    setMessage(null)
    const result = await subscribe({ form: values, consent, website, productId }).catch(() => null)
    if (result?.ok) {
      setStatus('done')
      return
    }
    setStatus('idle')
    setErrors(result && !result.ok ? (result.fieldErrors ?? {}) : {})
    setMessage(result && !result.ok ? result.message : 'Nie udało się wysłać zgłoszenia. Sprawdź połączenie i spróbuj ponownie.')
    const first = SIGNUP_FIELD_ORDER.find((field) => result && !result.ok && result.fieldErrors?.[field])
    if (first) document.getElementById(`${uid}-${first}`)?.focus()
  }

  if (status === 'done') {
    return (
      <p
        className={cn('flex animate-[fade-up_320ms_var(--ease-out)_both] items-start gap-3', dark ? 'text-paper' : 'text-ink', className)}
        role="status"
      >
        <span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full', dark ? 'bg-paper text-brand' : 'bg-brand text-paper')}>
          <Check aria-hidden="true" size={14} strokeWidth={2.25} />
        </span>
        {successText}
      </p>
    )
  }

  const field = (name: keyof Values, label: string, props: { type?: string; autoComplete?: string; inputMode?: 'tel' | 'email' } = {}) => {
    const id = `${uid}-${name}`
    const error = errors[name]
    return (
      <div>
        <label className={cn('field-label', dark && 'text-paper/80')} htmlFor={id}>
          {label}
          {name === 'phone' && <span className={cn('font-normal', dark ? 'text-paper/50' : 'text-ink-faint')}> (opcjonalnie)</span>}
        </label>
        <input
          aria-describedby={error ? `${id}-blad` : undefined}
          aria-invalid={error ? true : undefined}
          autoComplete={props.autoComplete}
          className={cn('field-input', dark && 'field-input-dark')}
          id={id}
          inputMode={props.inputMode}
          name={name}
          onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
          type={props.type ?? 'text'}
          value={values[name]}
        />
        {error && (
          <p className={cn('field-message', dark ? 'text-[#f3b9a9]' : 'text-danger')} id={`${id}-blad`}>
            {error}
          </p>
        )}
      </div>
    )
  }

  return (
    <form className={cn('grid gap-4', className)} noValidate onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        {field('name', 'Imię', { autoComplete: 'given-name' })}
        {field('email', 'E-mail', { type: 'email', autoComplete: 'email', inputMode: 'email' })}
      </div>
      {withPhone && field('phone', 'Telefon', { type: 'tel', autoComplete: 'tel', inputMode: 'tel' })}
      {/* Newsletter to marketing — potrzebna jest osobna, niezaznaczona z góry zgoda. Powiadomienie o produkcie to odpowiedź na prośbę klienta. */}
      {!productId && (
        <div>
          <label className={cn('flex cursor-pointer items-start gap-3 text-[0.9375rem]', dark && 'text-paper/80')}>
            <input
              aria-describedby={errors.consent ? `${uid}-consent-blad` : undefined}
              aria-invalid={errors.consent ? true : undefined}
              checked={consent}
              className={cn('mt-0.5 size-5 shrink-0', dark ? 'accent-paper' : 'accent-ink')}
              id={`${uid}-consent`}
              onChange={(event) => setConsent(event.target.checked)}
              type="checkbox"
            />
            <span>{NEWSLETTER_CONSENT}</span>
          </label>
          {errors.consent && (
            <p className={cn('field-message', dark ? 'text-[#f3b9a9]' : 'text-danger')} id={`${uid}-consent-blad`}>
              {errors.consent}
            </p>
          )}
        </div>
      )}
      {/* Pole-pułapka na automaty — niewidoczne dla ludzi i czytników ekranu. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${uid}-www`}>Strona internetowa</label>
        <input autoComplete="off" id={`${uid}-www`} onChange={(event) => setWebsite(event.target.value)} tabIndex={-1} value={website} />
      </div>
      {message && (
        <p className={cn('text-sm', dark ? 'text-[#f3b9a9]' : 'text-danger')} role="alert">
          {message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button
          className={buttonClass({ size: 'lg', variant: dark ? 'light' : 'brand', className: 'px-7' })}
          disabled={status === 'sending'}
          type="submit"
        >
          {status === 'sending' ? 'Zapisuję…' : submitLabel}
        </button>
        <p className={cn('max-w-[40ch] text-[0.8125rem]', dark ? 'text-paper/55' : 'text-ink-faint')}>
          Dane posłużą wyłącznie do wysyłki tych wiadomości.{' '}
          <Link className="underline underline-offset-2" href={`/${LEGAL_SLUGS.privacy}`}>
            Polityka prywatności
          </Link>
        </p>
      </div>
    </form>
  )
}
