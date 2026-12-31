'use client'

import { useState, useTransition } from 'react'

import { Button } from '@/components/ui/Button'
import { login, type LoginState } from '@/lib/security/actions'

/** Drugi krok (kod z telefonu) pojawia się tylko na kontach, które mają go włączony. */
export function LoginForm() {
  const [state, setState] = useState<LoginState>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [pending, start] = useTransition()
  const needsCode = Boolean(state?.needsCode)

  return (
    <form
      className="mt-8 grid gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        const code = String(new FormData(event.currentTarget).get('code') ?? '')
        start(async () => {
          try {
            setState(await login(username, password, code))
          } catch (error) {
            // Udane logowanie kończy się przekierowaniem, które Next przekazuje jako wyjątek.
            if (error instanceof Error && 'digest' in error && String(error.digest).startsWith('NEXT_REDIRECT')) throw error
            setState({ message: 'Nie udało się połączyć. Sprawdź internet i spróbuj ponownie.' })
          }
        })
      }}
    >
      {/* W drugim kroku pola zostają w formularzu, żeby menedżer haseł je zapamiętał. */}
      <div className={needsCode ? 'hidden' : 'grid gap-5'}>
        <div>
          <label className="field-label" htmlFor="username">
            Nazwa użytkownika albo e-mail
          </label>
          <input autoCapitalize="none" autoComplete="username" autoCorrect="off" className="field-input" id="username" name="username" onChange={(event) => setUsername(event.target.value)} required spellCheck={false} value={username} />
        </div>
        <div>
          <label className="field-label" htmlFor="password">
            Hasło
          </label>
          <input autoComplete="current-password" className="field-input" id="password" name="password" onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
        </div>
      </div>
      {needsCode && (
        <div>
          <label className="field-label" htmlFor="code">
            Kod z aplikacji w telefonie
          </label>
          <input autoCapitalize="none" autoComplete="one-time-code" autoFocus className="field-input tabular tracking-[0.2em]" id="code" maxLength={12} name="code" required />
          <p className="mt-2 text-sm text-ink-soft">Nie masz telefonu? Wpisz jeden z kodów zapasowych.</p>
        </div>
      )}
      {state?.message && (
        <p className="text-danger" role="alert">
          {state.message}
        </p>
      )}
      <Button loading={pending} size="lg" type="submit" variant="brand">
        Zaloguj się
      </Button>
      {needsCode && (
        <Button disabled={pending} onClick={() => setState(null)} variant="secondary">
          Wróć
        </Button>
      )}
    </form>
  )
}
