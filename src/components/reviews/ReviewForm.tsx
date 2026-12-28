'use client'

import { Check } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'

import { buttonClass } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { submitReview } from '@/lib/review/actions'
import { REVIEW_RULES_URL } from '@/lib/review/rules'
import { REVIEW_BODY_MAX, REVIEW_FIELD_ORDER, type ReviewErrors } from '@/lib/validation'

const STAR = 'M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z'
const LABELS = ['', 'Słabo', 'Przeciętnie', 'Dobrze', 'Bardzo dobrze', 'Doskonale']

type Props = {
  token: string
  productId: number
  productTitle: string
  defaultAuthor: string
}

/**
 * Wybór gwiazdek: zwykłe pola wyboru (działają strzałkami i z czytnikiem ekranu),
 * gwiazdki podświetlają się do wskazanej, a podpis mówi słowami, co znaczy ocena.
 */
function StarInput({ name, value, onChange, describedBy }: { name: string; value: number; onChange: (value: number) => void; describedBy?: string }) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <fieldset aria-describedby={describedBy}>
      <legend className="field-label">Twoja ocena</legend>
      <div className="flex items-center gap-3">
        <div className="flex" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((star) => (
            <label className="cursor-pointer p-0.5" key={star} onMouseEnter={() => setHover(star)}>
              <input
                checked={value === star}
                className="peer sr-only"
                name={name}
                onChange={() => onChange(star)}
                type="radio"
                value={star}
              />
              <span className="sr-only">
                {star} {star === 1 ? 'gwiazdka' : star < 5 ? 'gwiazdki' : 'gwiazdek'} — {LABELS[star]}
              </span>
              <svg
                aria-hidden="true"
                className={cn(
                  'size-8 transition-[color,transform] duration-150 ease-out active:scale-90 peer-focus-visible:rounded-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink',
                  star <= shown ? 'text-star' : 'text-line-strong',
                )}
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d={STAR} />
              </svg>
            </label>
          ))}
        </div>
        <span aria-live="polite" className="text-sm text-ink-soft">
          {LABELS[shown]}
        </span>
      </div>
    </fieldset>
  )
}

/** Formularz opinii o jednym produkcie z zamówienia. Po wysłaniu opinia czeka na sprawdzenie w panelu. */
export function ReviewForm({ token, productId, productTitle, defaultAuthor }: Props) {
  const uid = useId()
  const [rating, setRating] = useState(0)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [authorName, setAuthorName] = useState(defaultAuthor)
  const [website, setWebsite] = useState('')
  const [errors, setErrors] = useState<ReviewErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (status === 'sending') return
    setStatus('sending')
    setMessage(null)
    const result = await submitReview({ token, productId, website, form: { rating, title, body, authorName } }).catch(() => null)
    if (result?.ok) {
      setStatus('done')
      return
    }
    setStatus('idle')
    setErrors(result && !result.ok ? (result.fieldErrors ?? {}) : {})
    setMessage(result && !result.ok ? result.message : 'Nie udało się wysłać opinii. Sprawdź połączenie i spróbuj ponownie.')
    const first = REVIEW_FIELD_ORDER.find((field) => result && !result.ok && result.fieldErrors?.[field])
    if (first) document.getElementById(`${uid}-${first}`)?.focus()
  }

  if (status === 'done') {
    return (
      <p className="flex animate-[fade-up_320ms_var(--ease-out)_both] items-start gap-3" role="status">
        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-brand text-paper">
          <Check aria-hidden="true" size={14} strokeWidth={2.25} />
        </span>
        Dziękujemy za opinię! Pojawi się przy produkcie, gdy ją sprawdzimy.
      </p>
    )
  }

  const error = (field: keyof ReviewErrors) =>
    errors[field] ? (
      <p className="field-message text-danger" id={`${uid}-${field}-blad`}>
        {errors[field]}
      </p>
    ) : null

  return (
    <form aria-label={`Opinia: ${productTitle}`} className="grid gap-5" noValidate onSubmit={submit}>
      <div id={`${uid}-rating`} tabIndex={-1}>
        <StarInput describedBy={errors.rating ? `${uid}-rating-blad` : undefined} name={`${uid}-ocena`} onChange={setRating} value={rating} />
        {error('rating')}
      </div>
      <div>
        <label className="field-label" htmlFor={`${uid}-body`}>
          Opinia
        </label>
        <textarea
          aria-describedby={errors.body ? `${uid}-body-blad` : `${uid}-body-opis`}
          aria-invalid={errors.body ? true : undefined}
          className="field-input min-h-32"
          id={`${uid}-body`}
          maxLength={REVIEW_BODY_MAX + 200}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Jak się siedzi, jak wygląda tkanina, jak przebiegła dostawa…"
          rows={5}
          value={body}
        />
        {errors.body ? (
          error('body')
        ) : (
          <p className="field-message text-ink-soft" id={`${uid}-body-opis`}>
            Co najmniej kilka zdań. Nie podawaj adresu ani telefonu.
          </p>
        )}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="field-label" htmlFor={`${uid}-title`}>
            Tytuł <span className="font-normal text-ink-faint">(opcjonalnie)</span>
          </label>
          <input className="field-input" id={`${uid}-title`} maxLength={80} onChange={(event) => setTitle(event.target.value)} value={title} />
        </div>
        <div>
          <label className="field-label" htmlFor={`${uid}-authorName`}>
            Podpis
          </label>
          <input
            aria-describedby={errors.authorName ? `${uid}-authorName-blad` : undefined}
            aria-invalid={errors.authorName ? true : undefined}
            className="field-input"
            id={`${uid}-authorName`}
            maxLength={40}
            onChange={(event) => setAuthorName(event.target.value)}
            value={authorName}
          />
          {error('authorName')}
        </div>
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${uid}-www`}>Strona internetowa</label>
        <input autoComplete="off" id={`${uid}-www`} onChange={(event) => setWebsite(event.target.value)} tabIndex={-1} value={website} />
      </div>
      {message && (
        <p className="text-sm text-danger" role="alert">
          {message}
        </p>
      )}
      <div>
        <button className={buttonClass({ size: 'lg', variant: 'brand', className: 'px-7' })} disabled={status === 'sending'} type="submit">
          {status === 'sending' ? 'Wysyłam…' : 'Wyślij opinię'}
        </button>
        <p className="mt-3 max-w-[52ch] text-[0.8125rem] text-ink-faint">
          Wysyłając opinię, akceptujesz{' '}
          <a className="underline underline-offset-2" href={REVIEW_RULES_URL} rel="noopener" target="_blank">
            zasady wystawiania opinii
          </a>{' '}
          i zgadzasz się na jej publikację w sklepie wraz z podpisem.
        </p>
      </div>
    </form>
  )
}
