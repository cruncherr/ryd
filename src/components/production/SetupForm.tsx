'use client'

import { useActionState } from 'react'

import { Button } from '@/components/ui/Button'
import { createOwner } from '@/lib/security/actions'

export function SetupForm({ token, minLength }: { token: string; minLength: number }) {
  const [state, action, pending] = useActionState(createOwner, null)
  return (
    <form action={action} className="mt-8 grid gap-5">
      <input name="token" type="hidden" value={token} />
      <div>
        <label className="field-label" htmlFor="email">
          Twój e-mail
        </label>
        <input autoCapitalize="none" autoComplete="username" className="field-input" id="email" name="email" required spellCheck={false} type="email" />
      </div>
      <div>
        <label className="field-label" htmlFor="password">
          Hasło
        </label>
        <input aria-describedby="password-hint" autoComplete="new-password" className="field-input" id="password" minLength={minLength} name="password" required type="password" />
        <p className="mt-2 text-sm text-ink-soft" id="password-hint">
          Co najmniej {minLength} znaków. Najłatwiej zapamiętać trzy lub cztery przypadkowe słowa.
        </p>
      </div>
      <div>
        <label className="field-label" htmlFor="repeat">
          Powtórz hasło
        </label>
        <input autoComplete="new-password" className="field-input" id="repeat" minLength={minLength} name="repeat" required type="password" />
      </div>
      {state && (
        <p className="text-danger" role="alert">
          {state.message}
        </p>
      )}
      <Button loading={pending} size="lg" type="submit" variant="brand">
        Zapisz i wejdź do panelu
      </Button>
    </form>
  )
}
