'use client'

import { Copy } from 'lucide-react'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/Button'
import { beginTwoFactor, changePassword, enableTwoFactor, turnOffTwoFactor } from '@/lib/security/actions'

import { useAction } from './Work'

const FAILED = 'Nie udało się zapisać. Sprawdź internet i spróbuj ponownie.'
const copy = (text: string) =>
  navigator.clipboard.writeText(text).then(
    () => toast('Skopiowano.'),
    () => toast.error('Przeglądarka nie pozwoliła skopiować. Przepisz ręcznie.'),
  )

const codeField = { autoCapitalize: 'none', autoComplete: 'one-time-code', className: 'field-input tabular max-w-48 tracking-[0.2em]', maxLength: 12, name: 'code', required: true } as const

export function TwoFactor({ enabled }: { enabled: boolean }) {
  const [setup, setSetup] = useState<{ svg: string; key: string; url: string } | null>(null)
  const [recovery, setRecovery] = useState<string[] | null>(null)
  const [turningOff, setTurningOff] = useState(false)
  const [pending, start] = useTransition()
  const off = useAction()

  const guarded = (work: () => Promise<void>) => start(() => work().catch(() => void toast.error(FAILED)))

  if (recovery) {
    return (
      <div className="rounded-[var(--radius-panel)] bg-notice p-5 sm:p-6" role="status">
        <p className="font-medium">Włączone. Zapisz kody zapasowe.</p>
        <p className="mt-1 max-w-[60ch]">Każdy z nich wpuści Cię raz, gdy nie masz telefonu. Wydrukuj je albo przepisz, bo nie pokażemy ich drugi raz.</p>
        <ul className="tabular mt-4 grid max-w-sm grid-cols-2 gap-x-8 gap-y-1.5 text-lg">
          {recovery.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => copy(recovery.join('\n'))} variant="secondary">
            <Copy aria-hidden="true" size={17} strokeWidth={1.75} />
            Kopiuj kody
          </Button>
          <Button onClick={() => window.location.reload()} variant="brand">
            Mam je zapisane
          </Button>
        </div>
      </div>
    )
  }

  if (enabled) {
    if (!turningOff) {
      return (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <p className="font-medium text-success">Włączony</p>
          <Button onClick={() => setTurningOff(true)} variant="secondary">
            Wyłącz
          </Button>
        </div>
      )
    }
    return (
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          const code = new FormData(event.currentTarget).get('code')
          off.run(() => turnOffTwoFactor(code), () => setTurningOff(false))
        }}
      >
        <label className="field-label mb-0" htmlFor="kod-wylacz">
          Wpisz kod z aplikacji, żeby wyłączyć
        </label>
        <input {...codeField} autoFocus id="kod-wylacz" />
        <div className="flex flex-wrap gap-2">
          <Button loading={off.pending} type="submit">
            Wyłącz kod z telefonu
          </Button>
          <Button disabled={off.pending} onClick={() => setTurningOff(false)} variant="secondary">
            Anuluj
          </Button>
        </div>
      </form>
    )
  }

  if (!setup) {
    return (
      <Button
        loading={pending}
        onClick={() =>
          guarded(async () => {
            const result = await beginTwoFactor()
            if (result.ok) setSetup(result)
            else toast.error(result.message)
          })
        }
        variant="brand"
      >
        Włącz kod z telefonu
      </Button>
    )
  }

  return (
    <form
      className="grid gap-6 sm:grid-cols-[auto_1fr]"
      onSubmit={(event) => {
        event.preventDefault()
        const code = new FormData(event.currentTarget).get('code')
        guarded(async () => {
          const result = await enableTwoFactor(code)
          if (result.ok) setRecovery(result.recovery)
          else toast.error(result.message)
        })
      }}
    >
      {/* Obrazek rysuje nasz serwer, więc klucz nie trafia do żadnej innej strony. */}
      <div aria-label="Kod QR do aplikacji" className="w-52 overflow-hidden rounded-[var(--radius-field)] border border-line bg-white [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: setup.svg }} role="img" />
      <div className="grid content-start gap-5">
        <ol className="grid max-w-[52ch] list-decimal gap-2 pl-5">
          <li>Otwórz aplikację z kodami i wybierz dodanie konta.</li>
          <li>
            Zeskanuj obrazek. Jeśli robisz to na tym samym telefonie,{' '}
            <a className="font-medium underline underline-offset-4" href={setup.url}>
              otwórz aplikację
            </a>{' '}
            albo wpisz klucz: <span className="tabular font-medium break-all">{setup.key}</span>
          </li>
          <li>Wpisz kod, który pokaże aplikacja.</li>
        </ol>
        <div>
          <label className="field-label" htmlFor="kod-wlacz">
            Kod z aplikacji
          </label>
          <input {...codeField} id="kod-wlacz" inputMode="numeric" />
        </div>
        <Button className="justify-self-start" loading={pending} type="submit" variant="brand">
          Sprawdź i włącz
        </Button>
      </div>
    </form>
  )
}

export function PasswordForm({ email, minLength }: { email: string; minLength: number }) {
  const { pending, run } = useAction()
  return (
    <form
      className="grid max-w-md gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const data = new FormData(form)
        if (data.get('next') !== data.get('repeat')) return void toast.error('Nowe hasła różnią się od siebie.')
        run(() => changePassword(data.get('current'), data.get('next')), () => form.reset())
      }}
    >
      <input autoComplete="username" className="hidden" defaultValue={email} name="email" readOnly tabIndex={-1} type="email" />
      <div>
        <label className="field-label" htmlFor="obecne">
          Obecne hasło
        </label>
        <input autoComplete="current-password" className="field-input" id="obecne" name="current" required type="password" />
      </div>
      <div>
        <label className="field-label" htmlFor="nowe">
          Nowe hasło (co najmniej {minLength} znaków)
        </label>
        <input autoComplete="new-password" className="field-input" id="nowe" minLength={minLength} name="next" required type="password" />
      </div>
      <div>
        <label className="field-label" htmlFor="powtorz">
          Powtórz nowe hasło
        </label>
        <input autoComplete="new-password" className="field-input" id="powtorz" minLength={minLength} name="repeat" required type="password" />
      </div>
      <Button className="justify-self-start" loading={pending} type="submit" variant="brand">
        Zmień hasło
      </Button>
    </form>
  )
}
